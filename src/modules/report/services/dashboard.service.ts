import { Injectable } from '@nestjs/common'
import { InjectModel } from '@nestjs/mongoose'
import { FilterQuery, Model } from 'mongoose'
import { hasPermissions } from '@app/common/auth/access-policy'
import type { AuthUser } from '@app/common/auth/auth-user'
import { ApprovalService } from '../../approval/services/approval.service'
import { BLOG_PERMISSIONS } from '../../blog/blog.permissions'
import { BlogPost, BlogPostStatus } from '../../blog/schemas/blog-post.schema'
import { CONTACT_PERMISSIONS } from '../../contact/contact.permissions'
import { Contact, ContactStatus } from '../../contact/schemas/contact.schema'
import { EVENT_PERMISSIONS } from '../../event/event.permissions'
import { CalendarEvent, EventStatus } from '../../event/schemas/event.schema'
import { MEMBER_PERMISSIONS } from '../../member/member.permissions'
import { Member, MemberField, MemberStatus } from '../../member/schemas/member.schema'
import { DashboardResponse, MemberReport, MonthCount } from '../dto/dashboard.response'
import { lastMonths, Month, REPORT_TIMEZONE } from '../report-period'

const MEMBER_MONTHS = 12
const CONTENT_MONTHS = 6
const RECENT_APPLICATIONS = 5
const UNDECIDED = [MemberStatus.Pending, MemberStatus.Reviewing, MemberStatus.NeedsInfo]

/** The figures of the dashboard. Only reads, and only what the user may read elsewhere. */
@Injectable()
export class DashboardService {
  constructor(
    @InjectModel(Member.name) private readonly memberModel: Model<Member>,
    @InjectModel(Contact.name) private readonly contactModel: Model<Contact>,
    @InjectModel(BlogPost.name) private readonly postModel: Model<BlogPost>,
    @InjectModel(CalendarEvent.name) private readonly eventModel: Model<CalendarEvent>,
    private readonly approvalService: ApprovalService
  ) {}

  async overview(user: AuthUser, now = new Date()): Promise<DashboardResponse> {
    const may = (permission: string) => hasPermissions(user, [permission])
    const contentMonths = lastMonths(now, CONTENT_MONTHS)
    const [members, approvals, contacts, posts, events] = await Promise.all([
      may(MEMBER_PERMISSIONS.Read) ? this.members(now) : null,
      this.approvals(user),
      may(CONTACT_PERMISSIONS.Read) ? this.contacts() : null,
      may(BLOG_PERMISSIONS.Manage)
        ? this.monthly(this.postModel, 'createdAt', contentMonths, { status: BlogPostStatus.Published })
        : null,
      may(EVENT_PERMISSIONS.Manage)
        ? this.monthly(this.eventModel, 'createdAt', contentMonths, { status: EventStatus.Published })
        : null
    ])
    return { members, approvals, contacts, content: { posts, events } }
  }

  private async members(now: Date): Promise<MemberReport> {
    const months = lastMonths(now, MEMBER_MONTHS)
    const approved = { status: MemberStatus.Approved }
    const [total, pending, applications, approvals, byField, recent] = await Promise.all([
      this.memberModel.countDocuments(approved),
      this.memberModel.countDocuments({ status: { $in: UNDECIDED } }),
      this.monthly(this.memberModel, 'createdAt', months),
      this.monthly(this.memberModel, 'approvedAt', months, approved),
      this.memberModel.aggregate<{ _id: MemberField | null; total: number }>([
        { $match: approved },
        { $group: { _id: { $ifNull: ['$field', null] }, total: { $sum: 1 } } },
        { $sort: { total: -1, _id: 1 } }
      ]),
      this.memberModel
        .find()
        .sort({ createdAt: -1, _id: -1 })
        .limit(RECENT_APPLICATIONS)
        .select('name email status createdAt')
        .exec()
    ])
    return {
      total,
      pending,
      newThisMonth: approvals[MEMBER_MONTHS - 1].total,
      newLastMonth: approvals[MEMBER_MONTHS - 2].total,
      applications,
      approvals,
      byField: byField.map(({ _id, total }) => ({ field: _id, total })),
      recent: recent.map(({ id, name, email, status, createdAt }) => ({
        id: id as string,
        name,
        email,
        status,
        createdAt
      }))
    }
  }

  private async approvals(user: AuthUser): Promise<DashboardResponse['approvals']> {
    // `summary` rejects a user who may decide nothing.
    if (!this.approvalService.typesFor(user).length) return null
    const byType = await this.approvalService.summary(user)
    return { total: Object.values(byType).reduce((sum, count) => sum + count, 0), byType }
  }

  private async contacts() {
    return { new: await this.contactModel.countDocuments({ status: ContactStatus.New }) }
  }

  /** How many records have their `field` date in each month. A month without any counts 0. */
  private async monthly<T>(
    model: Model<T>,
    field: 'createdAt' | 'approvedAt',
    months: Month[],
    filter: FilterQuery<T> = {}
  ): Promise<MonthCount[]> {
    const totals = await model.aggregate<{ _id: string; total: number }>([
      { $match: { ...filter, [field]: { $gte: months[0].start } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m', date: `$${field}`, timezone: REPORT_TIMEZONE } },
          total: { $sum: 1 }
        }
      }
    ])
    const byMonth = new Map(totals.map(({ _id, total }) => [_id, total]))
    return months.map(({ key }) => ({ month: key, total: byMonth.get(key) ?? 0 }))
  }
}
