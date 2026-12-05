import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose'

/** How often visitors searched for a text. Nothing about who searched is kept. */
@Schema({ versionKey: false })
export class SearchTerm {
  /** The text without accents or letter case, so that `lua` and `Lúa` count together. */
  @Prop({ type: String, required: true, unique: true })
  key: string

  /** As it was last typed. */
  @Prop({ type: String, required: true })
  term: string

  @Prop({ type: Number, default: 0 })
  count: number

  @Prop({ type: Date, required: true })
  searchedAt: Date
}

export const SearchTermSchema = SchemaFactory.createForClass(SearchTerm)
SearchTermSchema.index({ count: -1, searchedAt: -1 })
