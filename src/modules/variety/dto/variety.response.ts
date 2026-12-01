import {
  CirculationForm,
  CropGroup,
  ReviewStatus,
  Validity,
  VarietyDocument
} from '../schemas/variety.schema'

/** What the website shows. */
export class PublicVarietyResponse {
  id: string
  name: string
  code: string
  cropGroup: CropGroup
  species: string
  form: CirculationForm
  author?: string
  decisionNumber?: string
  issuedOn?: string
  growthDuration?: string
  averageYield?: string
  region?: string
  validity: Validity
  /** Name of the decision file, when there is one. */
  documentName?: string

  static from(variety: VarietyDocument): PublicVarietyResponse {
    return {
      id: variety.id,
      name: variety.name,
      code: variety.code,
      cropGroup: variety.cropGroup,
      species: variety.species,
      form: variety.form,
      author: variety.author,
      decisionNumber: variety.decisionNumber,
      issuedOn: variety.issuedOn,
      growthDuration: variety.growthDuration,
      averageYield: variety.averageYield,
      region: variety.region,
      validity: variety.validity,
      documentName: variety.document?.originalName
    }
  }
}

/** For the owner and the office. */
export class VarietyResponse extends PublicVarietyResponse {
  memberId: string
  /** Name of the owner, in the lists of the office. */
  ownerName?: string
  status: ReviewStatus
  rejectReason?: string
  revision: number
  updatedAt: Date

  static fromReview(variety: VarietyDocument, ownerName?: string): VarietyResponse {
    return {
      ...PublicVarietyResponse.from(variety),
      memberId: variety.memberId.toString(),
      ownerName,
      status: variety.status,
      rejectReason: variety.rejectReason,
      revision: variety.revision,
      updatedAt: variety.updatedAt
    }
  }
}
