import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose'

/** One value per website language. */
@Schema({ _id: false })
export class LocalizedText {
  @Prop({ type: String, default: '' })
  vi: string

  @Prop({ type: String, default: '' })
  en: string
}

export const LocalizedTextSchema = SchemaFactory.createForClass(LocalizedText)
