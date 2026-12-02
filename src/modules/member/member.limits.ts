export const MAX_ATTACHMENTS = 5

/** Of all the files of one application, before encoding. */
export const MAX_ATTACHMENTS_SIZE = 5 * 1024 * 1024

/** Room for the files once encoded, plus the other fields. */
export const APPLICATION_BODY_LIMIT = 7 * 1024 * 1024

/** Of the profile of a member: the representatives and the image of the member. */
export const MAX_REPRESENTATIVES = 5

/** Of one image of the profile, once encoded: room for 5 MB. */
export const MAX_PROFILE_IMAGE_LENGTH = 7 * 1024 * 1024

/** Room for the images of a profile once encoded, under the 16 MB of one document. */
export const PROFILE_BODY_LIMIT = 15 * 1024 * 1024
