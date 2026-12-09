// Outgoing mail attachments: validation shared by every send channel.
// Kept free of runtime imports so it can be unit tested with `node --test`.

export const MAX_SEND_ATTACHMENT_COUNT = 10;
export const MAX_SEND_ATTACHMENT_BYTES = 3 * 1024 * 1024;

export type SendAttachment = {
    filename: string,
    mimeType: string,
    /** standard base64, canonical padding */
    content: string,
}

export type SendboxAttachment = {
    filename: string,
    mimeType: string,
    size: number,
}

export type SendAttachmentMessages = {
    AttachmentTooManyMsg: string,
    AttachmentInvalidNameMsg: string,
    AttachmentInvalidTypeMsg: string,
    AttachmentTooLargeMsg: string,
    AttachmentInvalidContentMsg: string,
}

const BASE64_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
// control characters, quotes and path separators would allow header injection
// or path tricks in the generated MIME part
// eslint-disable-next-line no-control-regex
const UNSAFE_FILENAME_REGEX = /[\x00-\x1f\x7f"\\/]/;
const MIME_TYPE_REGEX = /^[-a-zA-Z0-9!#$&^_.+]+\/[-a-zA-Z0-9!#$&^_.+]+$/;
const MAX_BASE64_LENGTH = MAX_SEND_ATTACHMENT_BYTES / 3 * 4;

const getPaddingLength = (content: string): number => {
    if (content.endsWith("==")) return 2;
    if (content.endsWith("=")) return 1;
    return 0;
}

const isCanonicalBase64 = (content: string): boolean => {
    if (!content || content.length % 4 !== 0) return false;
    const padding = getPaddingLength(content);
    const bodyLength = content.length - padding;
    for (let i = 0; i < bodyLength; i++) {
        if (BASE64_ALPHABET.indexOf(content[i]) < 0) return false;
    }
    // the unused low bits of the last symbol must be zero
    if (padding === 2 && (BASE64_ALPHABET.indexOf(content[bodyLength - 1]) & 15)) return false;
    if (padding === 1 && (BASE64_ALPHABET.indexOf(content[bodyLength - 1]) & 3)) return false;
    return true;
}

export const getBase64DecodedSize = (content: string): number => {
    return content.length / 4 * 3 - getPaddingLength(content);
}

export const normalizeSendAttachments = (
    input: unknown, msgs: SendAttachmentMessages
): SendAttachment[] | undefined => {
    if (input === undefined || input === null) return undefined;
    if (!Array.isArray(input) || input.length > MAX_SEND_ATTACHMENT_COUNT) {
        throw new Error(msgs.AttachmentTooManyMsg);
    }
    if (input.length === 0) return undefined;
    let totalSize = 0;
    return input.map((item) => {
        const record = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
        const { filename, content } = record;
        if (typeof filename !== "string" || !filename.trim()
            || filename.length > 180 || UNSAFE_FILENAME_REGEX.test(filename)) {
            throw new Error(msgs.AttachmentInvalidNameMsg);
        }
        const mimeType = record.mimeType ?? record.contentType ?? record.type ?? "application/octet-stream";
        if (typeof mimeType !== "string" || mimeType.length > 127 || !MIME_TYPE_REGEX.test(mimeType)) {
            throw new Error(msgs.AttachmentInvalidTypeMsg);
        }
        if (typeof content !== "string") {
            throw new Error(msgs.AttachmentInvalidContentMsg);
        }
        // check the length before scanning so oversized input is rejected cheaply
        if (content.length > MAX_BASE64_LENGTH) {
            throw new Error(msgs.AttachmentTooLargeMsg);
        }
        if (!isCanonicalBase64(content)) {
            throw new Error(msgs.AttachmentInvalidContentMsg);
        }
        totalSize += getBase64DecodedSize(content);
        if (totalSize > MAX_SEND_ATTACHMENT_BYTES) {
            throw new Error(msgs.AttachmentTooLargeMsg);
        }
        return { filename, mimeType, content };
    });
}

export const toSendboxAttachments = (
    attachments: SendAttachment[] | undefined
): SendboxAttachment[] | undefined => {
    if (!attachments?.length) return undefined;
    return attachments.map(({ filename, mimeType, content }) => ({
        filename, mimeType, size: getBase64DecodedSize(content),
    }));
}
