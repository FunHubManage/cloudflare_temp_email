import { describe, it, expect } from 'vitest'
import { validateAttachmentFiles, encodeAttachments } from '../send-attachments'

const file = (overrides = {}) => ({ name: 'report.pdf', size: 5, type: 'application/pdf', ...overrides })
describe('send attachments', () => {
  it('accepts no files', async () => expect(await encodeAttachments([], () => {})).toEqual([]))
  it('preserves filename, MIME and base64', async () => expect(await encodeAttachments([file()], async () => 'SGVsbG8=')).toEqual([{ filename: 'report.pdf', mimeType: 'application/pdf', content: 'SGVsbG8=' }]))
  it('uses safe fallback MIME', async () => expect((await encodeAttachments([file({type:''})], async () => 'SGVsbG8='))[0].mimeType).toBe('application/octet-stream'))
  it('rejects more than ten files', () => expect(() => validateAttachmentFiles(Array(11).fill(file()))).toThrow('attachmentCount'))
  it('accepts exactly 3 MiB', () => expect(() => validateAttachmentFiles([file({size:3145728})])).not.toThrow())
  it('rejects combined size overflow', () => expect(() => validateAttachmentFiles([file({size:2000000}),file({size:2000000})])).toThrow('attachmentSize'))
  it.each(['../report.pdf','a".txt','a\r\nBcc.txt','a\\b.txt'])('rejects unsafe filename %s', name => expect(() => validateAttachmentFiles([file({name})])).toThrow('attachmentName'))
  it('validates before reading files', async () => { let read=false; await expect(encodeAttachments([file({size:4000000})],async()=>{read=true})).rejects.toThrow('attachmentSize'); expect(read).toBe(false) })
  it('does not hide read errors', async () => { await expect(encodeAttachments([file()],async()=>{throw Error('attachmentRead')})).rejects.toThrow('attachmentRead') })
})

import { formatAttachmentSize, isAttachmentError } from '../send-attachments'
describe('attachment helpers', () => {
  it('formats sizes', () => {
    expect(formatAttachmentSize(512)).toBe('512 B')
    expect(formatAttachmentSize(2048)).toBe('2.0 KB')
    expect(formatAttachmentSize(3145728)).toBe('3.00 MB')
  })
  it('only treats known keys as attachment errors', () => {
    expect(isAttachmentError(new Error('attachmentSize'))).toBe(true)
    expect(isAttachmentError(new Error('attachment rejected by server'))).toBe(false)
    expect(isAttachmentError(new Error('Network Error'))).toBe(false)
  })
})
