import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose'
import { HydratedDocument } from 'mongoose'
import { LocalizedText, LocalizedTextSchema } from './localized-text.schema'

/** There is one council page; this is its key, which keeps the first save from running twice. */
export const COUNCIL_KEY = 'council'

const localized = () => ({ type: LocalizedTextSchema, default: () => ({}) })

@Schema({ _id: false })
export class CouncilExpert {
  /** `PGS.TS. Nguyễn Văn E` */
  @Prop(localized()) name: LocalizedText
  /** The field of expertise. */
  @Prop(localized()) field: LocalizedText
  /** Where the expert works. */
  @Prop(localized()) organization: LocalizedText
  /** Empty when the expert has no photo. */
  @Prop({ type: String, default: '' }) avatarUrl: string
}

@Schema({ _id: false })
export class CouncilStep {
  @Prop(localized()) title: LocalizedText
  @Prop(localized()) description: LocalizedText
}

@Schema({ timestamps: true, versionKey: false })
export class CouncilPage {
  @Prop({ type: String, required: true, unique: true })
  key: string

  /** The line under the title of the page. */
  @Prop(localized()) description: LocalizedText

  @Prop(localized()) expertsEyebrow: LocalizedText
  @Prop(localized()) expertsTitle: LocalizedText

  @Prop({ type: [CouncilExpert], default: [] })
  experts: CouncilExpert[]

  @Prop(localized()) processTitle: LocalizedText

  @Prop({ type: [CouncilStep], default: [] })
  steps: CouncilStep[]

  /** Set by Mongoose. */
  updatedAt: Date
}

export type CouncilPageDocument = HydratedDocument<CouncilPage>
export const CouncilPageSchema = SchemaFactory.createForClass(CouncilPage)
