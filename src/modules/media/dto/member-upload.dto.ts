import { IsBase64, IsNotEmpty, IsString, MaxLength } from 'class-validator'

export class MemberUploadDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  filename: string

  /** Base64-encoded file content. The type and the folder are decided by the server. */
  @IsBase64()
  @IsNotEmpty()
  data: string
}
