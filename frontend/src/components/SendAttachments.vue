<script setup>
import { computed, ref } from 'vue'
import { AttachFileRound } from '@vicons/material'
import { useScopedI18n } from '@/i18n/app'
import {
    MAX_ATTACHMENT_BYTES, formatAttachmentSize, validateAttachmentFiles,
} from '../utils/send-attachments'

// Files stay in memory only: they are never written to browser storage and
// are uploaded only when the mail is sent.
const files = defineModel('files', { type: Array, default: () => [] })
const props = defineProps({
    disabled: { type: Boolean, default: false },
})

const message = useMessage()
const { t } = useScopedI18n('components.SendAttachments')
const inputRef = ref(null)

const totalSize = computed(() => files.value.reduce((sum, file) => sum + file.size, 0))

const addFiles = (fileList) => {
    const selected = [...files.value, ...Array.from(fileList || [])]
    try {
        validateAttachmentFiles(selected)
        files.value = selected
    } catch (error) {
        message.error(t(error.message))
    }
}

const onSelect = (event) => {
    addFiles(event.target.files)
    event.target.value = ''
}

const onDrop = (event) => {
    if (props.disabled) return
    addFiles(event.dataTransfer?.files)
}

const remove = (index) => {
    if (props.disabled) return
    files.value = files.value.filter((_, i) => i !== index)
}
</script>

<template>
    <div class="send-attachments" data-testid="send-attachments" @dragover.prevent @drop.prevent="onDrop">
        <div class="send-attachments-bar">
            <input ref="inputRef" type="file" multiple hidden :disabled="disabled"
                :aria-label="t('chooseAttachments')" @change="onSelect" />
            <n-button size="small" tertiary :disabled="disabled" @click="inputRef?.click()">
                <template #icon><n-icon :component="AttachFileRound" /></template>
                {{ t('chooseAttachments') }}
            </n-button>
            <n-text depth="3" class="send-attachments-help">
                {{ files.length
                    ? t('attachmentSummary', {
                        count: files.length,
                        size: formatAttachmentSize(totalSize),
                        max: formatAttachmentSize(MAX_ATTACHMENT_BYTES),
                    })
                    : t('attachmentHelp') }}
            </n-text>
        </div>
        <div v-if="files.length" class="send-attachments-list">
            <n-tag v-for="(file, index) in files" :key="`${index}-${file.name}`" closable :disabled="disabled"
                :bordered="false" @close="remove(index)">
                <span class="send-attachments-name">{{ file.name }}</span>
                <span class="send-attachments-size">{{ formatAttachmentSize(file.size) }}</span>
            </n-tag>
        </div>
    </div>
</template>

<style scoped>
.send-attachments {
    padding: 10px 14px;
    border-bottom: 1px solid rgba(128, 128, 128, 0.18);
}

.send-attachments-bar {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px 12px;
}

.send-attachments-help {
    font-size: 13px;
}

.send-attachments-list {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 10px;
}

.send-attachments-list :deep(.n-tag) {
    max-width: 100%;
}

.send-attachments-name {
    overflow-wrap: anywhere;
}

.send-attachments-size {
    margin-left: 8px;
    opacity: 0.6;
}
</style>
