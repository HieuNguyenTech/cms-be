import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose'

/** One list per website language. */
@Schema({ _id: false })
export class LocalizedList {
  @Prop({ type: [String], default: [] })
  vi: string[]

  @Prop({ type: [String], default: [] })
  en: string[]
}

export const LocalizedListSchema = SchemaFactory.createForClass(LocalizedList)
