import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose'
import { HydratedDocument } from 'mongoose'
import { PUBLICATION_KINDS, PublicationKind } from '../publication.types'

@Schema({ _id: false })
export class PublicationStat {
  @Prop({ type: String, required: true, trim: true })
  value: string

  @Prop({ type: String, required: true, trim: true })
  label: string
}

@Schema({ _id: false })
export class PublicationChapter {
  @Prop({ type: String, required: true, trim: true })
  title: string

  /** First page of the chapter in the file. */
  @Prop({ type: Number, required: true })
  page: number
}

@Schema({ _id: false })
export class PublicationExcerpt {
  @Prop({ type: String, default: '', trim: true })
  label: string

  @Prop({ type: String, required: true, trim: true })
  text: string
}

@Schema({ timestamps: true, versionKey: false })
export class Publication {
  /** Address of the publication on the website, made from the title. */
  @Prop({ type: String, required: true, unique: true, trim: true })
  slug: string

  @Prop({ type: String, required: true, trim: true })
  title: string

  @Prop({ type: String, enum: PUBLICATION_KINDS, default: 'report' })
  kind: PublicationKind

  @Prop({ type: Number, default: null })
  year: number | null

  @Prop({ type: Number, default: null })
  pageCount: number | null

  /** Short text under the title. */
  @Prop({ type: String, default: '', trim: true })
  description: string

  /** The "about" text of the detail page; paragraphs are separated by a blank line. */
  @Prop({ type: String, default: '', trim: true })
  about: string

  @Prop({ type: String, default: '', trim: true })
  coverUrl: string

  /** The file to read online and to download. */
  @Prop({ type: String, default: '', trim: true })
  pdfUrl: string

  @Prop({ type: [PublicationStat], default: [] })
  stats: PublicationStat[]

  @Prop({ type: [PublicationChapter], default: [] })
  chapters: PublicationChapter[]

  @Prop({ type: [PublicationExcerpt], default: [] })
  excerpts: PublicationExcerpt[]

  /** Ids of the publications offered as related reading. */
  @Prop({ type: [String], default: [] })
  related: string[]

  /** Lower numbers are shown first. */
  @Prop({ type: Number, default: 0 })
  order: number
}

export type PublicationDocument = HydratedDocument<Publication>
export const PublicationSchema = SchemaFactory.createForClass(Publication)
