import { IsBase64, IsInt, IsNotEmpty, IsString, Max, MaxLength, Min } from 'class-validator'

/** The largest video the library takes. */
export const MAX_VIDEO_BYTES = 2 * 1024 * 1024 * 1024

export class StartVideoUploadDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  filename: string

  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  mimeType: string

  /** Size of the whole file, in bytes. */
  @IsInt()
  @Min(1)
  @Max(MAX_VIDEO_BYTES)
  size: number
}

export class VideoChunkDto {
  /** Where the chunk starts in the file; it must be the size received so far. */
  @IsInt()
  @Min(0)
  offset: number

  @IsBase64()
  @IsNotEmpty()
  data: string
}
