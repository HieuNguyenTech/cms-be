import { OmitType } from '@nestjs/swagger'
import { CreateEventDto, UpdateEventDto } from './event.dto'

/** The office decides the status. */
const OFFICE_FIELDS = ['status'] as const

export class CreateOwnEventDto extends OmitType(CreateEventDto, OFFICE_FIELDS) {}
export class UpdateOwnEventDto extends OmitType(UpdateEventDto, OFFICE_FIELDS) {}
