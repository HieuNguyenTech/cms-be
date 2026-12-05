import { BannerButton, BannerDocument } from '../schemas/banner.schema'
import { LocalizedText } from '../schemas/localized-text.schema'

// Banners saved before they had text carry none of these.
const localized = (value?: LocalizedText): LocalizedText => ({
  vi: value?.vi ?? '',
  en: value?.en ?? ''
})

const button = (value?: BannerButton): BannerButton => ({
  text: localized(value?.text),
  url: localized(value?.url)
})

export class BannerResponse {
  id: string
  imageUrl: string
  label: LocalizedText
  title: LocalizedText
  description: LocalizedText
  primaryButton: BannerButton
  secondaryButton: BannerButton
  order: number

  static from(banner: BannerDocument): BannerResponse {
    return {
      id: banner.id as string,
      imageUrl: banner.imageUrl,
      label: localized(banner.label),
      title: localized(banner.title),
      description: localized(banner.description),
      primaryButton: button(banner.primaryButton),
      secondaryButton: button(banner.secondaryButton),
      order: banner.order
    }
  }
}
