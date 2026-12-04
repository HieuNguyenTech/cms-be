import { OnModuleDestroy } from '@nestjs/common'
import { OnGatewayInit, WebSocketGateway } from '@nestjs/websockets'
import { Subscription } from 'rxjs'
import type { Namespace, Socket } from 'socket.io'
import { hasPermissions } from '@app/common/auth/access-policy'
import { AuthService } from '../auth/services/auth.service'
import { MEMBER_PERMISSIONS } from '../member/member.permissions'
import { ApprovalEvent, ApprovalEvents } from './services/approval-events'
import { ApprovalService } from './services/approval.service'

/** How often open sockets are checked: they outlive logouts and changes of roles. */
const RECHECK_MS = 60_000

const typeRoom = (type: string) => `type:${type}`
const userRoom = (userId: string) => `user:${userId}`

/**
 * Pushes changes of requests: to the office by type, and to the member who sent them. A client
 * connects with `auth: { token }` and reloads its lists over HTTP after every reconnection.
 */
@WebSocketGateway({ namespace: '/approvals' })
export class ApprovalGateway implements OnGatewayInit, OnModuleDestroy {
  private server: Namespace
  private subscription?: Subscription
  private timer?: NodeJS.Timeout

  constructor(
    private readonly authService: AuthService,
    private readonly approvalService: ApprovalService,
    private readonly events: ApprovalEvents
  ) {}

  afterInit(server: Namespace) {
    this.server = server
    // Before the connection is accepted, so that no event reaches an unknown client.
    server.use((socket, next) => {
      this.authorize(socket).then(
        () => next(),
        () => next(new Error('Authentication required'))
      )
    })
    this.subscription = this.events.changes.subscribe((event) => this.send(event))
    this.timer = setInterval(() => void this.recheck(), RECHECK_MS)
    this.timer.unref()
  }

  onModuleDestroy() {
    this.subscription?.unsubscribe()
    clearInterval(this.timer)
  }

  private send({ name, userId, data }: ApprovalEvent): void {
    this.server.to([typeRoom(data.type), userRoom(userId)]).emit(name, data)
  }

  private async authorize(socket: Socket): Promise<void> {
    const token: unknown = socket.handshake.auth?.token
    if (typeof token !== 'string') throw new Error('No token')
    const user = await this.authService.authenticate(token)
    const rooms = this.approvalService.typesFor(user).map(typeRoom)
    if (hasPermissions(user, [MEMBER_PERMISSIONS.Portal])) rooms.push(userRoom(user.id))
    if (!rooms.length) throw new Error('Nothing to follow')
    for (const room of [...socket.rooms]) if (room !== socket.id) await socket.leave(room)
    await socket.join(rooms)
  }

  /** An expired token ends the socket: the client connects again with a fresh one. */
  private async recheck(): Promise<void> {
    for (const socket of this.server.sockets.values()) {
      await this.authorize(socket).catch(() => socket.disconnect(true))
    }
  }
}
