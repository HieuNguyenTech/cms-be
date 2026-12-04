import { Injectable } from '@nestjs/common'
import { Subject } from 'rxjs'
import { ApprovalResponse } from '../dto/approval.response'
import { ApprovalDocument } from '../schemas/approval.schema'

export interface ApprovalEvent {
  name: 'approval:created' | 'approval:updated' | 'approval:removed'
  userId: string
  data: ApprovalResponse
}

/** Carries changes from the service to the gateway. Kept in memory, so it reaches one instance. */
@Injectable()
export class ApprovalEvents {
  readonly changes = new Subject<ApprovalEvent>()

  publish(name: ApprovalEvent['name'], approval: ApprovalDocument): void {
    this.changes.next({ name, userId: approval.userId, data: ApprovalResponse.from(approval) })
  }
}
