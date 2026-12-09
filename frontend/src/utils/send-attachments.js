export const MAX_ATTACHMENT_BYTES = 3 * 1024 * 1024
export const MAX_ATTACHMENT_COUNT = 10

export function validateAttachmentFiles(files) {
    if (files.length > MAX_ATTACHMENT_COUNT) throw new Error('attachmentCount')
    if (files.reduce((sum, file) => sum + file.size, 0) > MAX_ATTACHMENT_BYTES) throw new Error('attachmentSize')
    for (const file of files) {
        if (!file.name.trim() || file.name.length > 180 || /[\x00-\x1f\x7f"\\/]/.test(file.name)) throw new Error('attachmentName')
    }
}

function readBase64(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onerror = () => reject(new Error('attachmentRead'))
        reader.onabort = () => reject(new Error('attachmentRead'))
        reader.onload = () => resolve(String(reader.result).split(',')[1])
        reader.readAsDataURL(file)
    })
}

export async function encodeAttachments(files, read = readBase64) {
    validateAttachmentFiles(files)
    return Promise.all(files.map(async file => ({
        filename: file.name,
        mimeType: file.type || 'application/octet-stream',
        content: await read(file),
    })))
}

export function formatAttachmentSize(bytes) {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / 1024 / 1024).toFixed(2)} MB`
}

export const isAttachmentError = (error) => /^attachment(Count|Size|Name|Read)$/.test(error?.message || '')
