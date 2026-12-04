import { OmitType } from '@nestjs/swagger'
import { CreateResearchProjectDto, UpdateResearchProjectDto } from './research-project.dto'

/** The office decides what is shown and what is related. */
const OFFICE_FIELDS = ['isPublished', 'related'] as const

export class CreateOwnResearchDto extends OmitType(CreateResearchProjectDto, OFFICE_FIELDS) {}
export class UpdateOwnResearchDto extends OmitType(UpdateResearchProjectDto, OFFICE_FIELDS) {}
