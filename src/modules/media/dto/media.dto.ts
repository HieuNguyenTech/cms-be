import { IsBase64, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator'

export class UploadMediaDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  filename: string

  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  mimeType: string

  /** Base64-encoded file content. */
  @IsBase64()
  @IsNotEmpty()
  data: string

  /** Relative folder under MEDIA_ROOT, for example: banners/2026. */
  @IsOptional()
  @IsString()
  @MaxLength(255)
  folder?: string
}
