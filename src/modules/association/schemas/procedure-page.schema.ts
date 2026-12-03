import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose'
import { HydratedDocument } from 'mongoose'
import { LocalizedText, LocalizedTextSchema } from './localized-text.schema'

/** The procedure pages of the website; it declares the same keys. */
export const PROCEDURE_KEYS = ['selfDeclaration', 'protection'] as const
export type ProcedureKey = (typeof PROCEDURE_KEYS)[number]

const localized = () => ({ type: LocalizedTextSchema, default: () => ({}) })

/** A small card of facts: "Căn cứ pháp lý", "Đối tượng"... */
@Schema({ _id: false })
export class ProcedureInfoCard {
  @Prop(localized()) label: LocalizedText
  @Prop(localized()) value: LocalizedText
}

/** One numbered step of "Trình tự thực hiện". */
@Schema({ _id: false })
export class ProcedureStep {
  @Prop(localized()) title: LocalizedText
  @Prop(localized()) description: LocalizedText
}

/** One item of "Thành phần hồ sơ", with the address of its template. */
@Schema({ _id: false })
export class ProcedureFile {
  @Prop(localized()) title: LocalizedText
  @Prop(localized()) description: LocalizedText
  /** Empty in a language means the other language's address is used. */
  @Prop(localized()) url: LocalizedText
}

/** The call to action at the foot of the page. */
@Schema({ _id: false })
export class ProcedureCallout {
  @Prop(localized()) title: LocalizedText
  @Prop(localized()) description: LocalizedText
  @Prop(localized()) buttonLabel: LocalizedText
  @Prop(localized()) buttonUrl: LocalizedText
}

@Schema({ timestamps: true, versionKey: false })
export class ProcedurePage {
  @Prop({ type: String, required: true, unique: true })
  key: string

  /** The line under the title of the page. */
  @Prop(localized()) description: LocalizedText

  @Prop({ type: [ProcedureInfoCard], default: [] })
  infoCards: ProcedureInfoCard[]

  @Prop(localized()) stepsTitle: LocalizedText

  @Prop({ type: [ProcedureStep], default: [] })
  steps: ProcedureStep[]

  @Prop(localized()) filesTitle: LocalizedText

  @Prop({ type: [ProcedureFile], default: [] })
  files: ProcedureFile[]

  @Prop({ type: ProcedureCallout, default: () => ({}) })
  callout: ProcedureCallout

  /** Set by Mongoose. */
  updatedAt: Date
}

export type ProcedurePageDocument = HydratedDocument<ProcedurePage>
export const ProcedurePageSchema = SchemaFactory.createForClass(ProcedurePage)
