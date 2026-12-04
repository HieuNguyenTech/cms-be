import { BadRequestException, Injectable, OnModuleInit } from '@nestjs/common'
import { InjectModel } from '@nestjs/mongoose'
import { Model, Types } from 'mongoose'
import { ListQueryDto, Paginated } from '@app/common/pagination/pagination'
import { ApplicantType, MemberDocument } from '../../member/schemas/member.schema'
import { MemberService } from '../../member/services/member.service'
import { SpeakerDto } from '../dto/event.dto'
import { CalendarEvent, Speaker } from '../schemas/event.schema'

export interface SpeakerOption extends Speaker {
  applicantType: ApplicantType
}

/**
 * How a member appears as a speaker. An individual speaks under their own name; an organisation
 * is spoken for by its representative, the one on its public page first.
 */
function speakerOf(member: MemberDocument): SpeakerOption {
  const organization = member.applicantType === ApplicantType.Organization
  // `profile.representative` and `representative` are what older records have.
  const representative =
    member.profile?.representatives?.find((person) => person.name)?.name ||
    member.profile?.representative ||
    member.representative
  const business = organization ? member.name : ''
  return {
    memberId: member._id,
    applicantType: member.applicantType,
    name: (organization && representative) || member.name,
    organization: { vi: business, en: business }
  }
}

/** Speakers are written in by hand, or copied from a member. */
@Injectable()
export class EventSpeakerService implements OnModuleInit {
  constructor(
    @InjectModel(CalendarEvent.name) private readonly eventModel: Model<CalendarEvent>,
    private readonly memberService: MemberService
  ) {}

  onModuleInit() {
    this.memberService.registerDeletion((memberId) => this.removeMember(memberId))
  }

  async findOptions(query: ListQueryDto): Promise<Paginated<SpeakerOption>> {
    return (await this.memberService.searchApproved(query)).map(speakerOf)
  }

  /**
   * The speakers to store. What a request leaves out is copied from the member. A speaker already on
   * the event (`current`) may stay after the approval of the member was withdrawn.
   */
  async resolve(speakers: SpeakerDto[], current: Speaker[] = []): Promise<Speaker[]> {
    const found = await this.memberService.findApproved(speakers.flatMap((speaker) => speaker.memberId ?? []))
    const members = new Map(found.map((member) => [member.id as string, member]))
    return speakers.map(({ memberId, name, organization, avatarUrl = '' }) => {
      if (!memberId) {
        if (!name) throw new BadRequestException('A speaker needs a name')
        return { name, organization: organization ?? { vi: '', en: '' }, avatarUrl }
      }
      const id = memberId.toLowerCase()
      const member = members.get(id)
      const source = member ? speakerOf(member) : current.find((item) => item.memberId?.toString() === id)
      if (!source) throw new BadRequestException('A speaker must be an approved member')
      return {
        memberId: new Types.ObjectId(id),
        name: name ?? source.name,
        organization: organization ?? source.organization,
        avatarUrl
      }
    })
  }

  /** A deleted member is no longer listed anywhere. */
  private async removeMember(memberId: string): Promise<void> {
    await this.eventModel.updateMany(
      { 'speakers.memberId': memberId },
      { $pull: { speakers: { memberId } } },
      { timestamps: false }
    )
  }
}
