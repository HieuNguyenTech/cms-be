import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose'
import { HydratedDocument } from 'mongoose'

/** An empty or missing text means that the website shows its default. */
export interface LocalizedValue {
  vi?: string
  en?: string
}

export interface ContactSettings {
  address?: LocalizedValue
  phone?: string
  fax?: string
  email?: string
  website?: string
  mapUrl?: string
  mapEmbed?: string
}

export interface SiteSettings {
  nameLine1?: LocalizedValue
  nameLine2?: LocalizedValue
  tagline?: string
  slogan?: LocalizedValue
  about?: LocalizedValue
  copyright?: LocalizedValue
  description?: LocalizedValue
  logoUrl?: string
  termsUrl?: string
  privacyUrl?: string
  applicationFormUrl?: string
  facebookUrl?: string
  youtubeUrl?: string
  socialLinks?: { icon: string; url: string }[]
}

export interface StoredMailSettings {
  host?: string
  port?: number
  user?: string
  /** Encrypted, see `secret-box`. */
  encryptedPassword?: string
  from?: string
  loginUrl?: string
}

export const SETTINGS_KEY = 'system'

/** A single document holds every setting. Each section is validated by its DTO and replaced whole. */
@Schema({ timestamps: true, versionKey: false, minimize: false })
export class Settings {
  @Prop({ type: String, required: true, unique: true })
  key: string

  @Prop({ type: Object, default: {} }) contact: ContactSettings
  @Prop({ type: Object, default: {} }) site: SiteSettings
  @Prop({ type: Object, default: {} }) mail: StoredMailSettings
}

export type SettingsDocument = HydratedDocument<Settings>
export const SettingsSchema = SchemaFactory.createForClass(Settings)
