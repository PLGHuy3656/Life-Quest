import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { ApiClientError } from '@/types/api'
import { ProofPhotoForm } from './ProofPhotoForm'

beforeEach(() => {
  URL.createObjectURL = vi.fn(() => 'blob:mock-preview')
  URL.revokeObjectURL = vi.fn()
})

describe('ProofPhotoForm (INT-01C.1 duplicate & similarity UI)', () => {
  it('shows exact duplicate error, disables submit, and clears when another image is chosen', async () => {
    const onSubmitPhoto = vi.fn().mockRejectedValueOnce(
      new ApiClientError({
        status: 409,
        code: 'PROOF_DUPLICATE_EXACT',
        message: 'Duplicate proof',
        details: {
          integrityStatus: 'EXACT_DUPLICATE',
          matchedReference: {
            executionId: 'exec-1',
            taskTitle: 'Chạy bộ sáng',
            completedAt: '2026-12-01T08:00:00.000Z'
          }
        }
      })
    ).mockResolvedValueOnce({ id: 'p-2', mediaId: 'm-2', url: '/api/v1/media/m-2' })

    render(<ProofPhotoForm label="Lưu ảnh minh chứng" onSubmitPhoto={onSubmitPhoto} />)

    const input = screen.getByTestId('proof-photo-input') as HTMLInputElement
    const fileA = new File(['abc'], 'dup.png', { type: 'image/png' })
    fireEvent.change(input, { target: { files: [fileA] } })

    fireEvent.click(screen.getByTestId('proof-photo-submit'))

    const alert = await screen.findByTestId('proof-duplicate-exact-error')
    expect(alert.textContent).toContain('Ảnh minh chứng đã được sử dụng')
    expect(alert.textContent).toContain('Chạy bộ sáng')
    expect(screen.getByTestId('proof-photo-submit')).toBeDisabled()

    // Selecting a new image clears the duplicate error and re-enables submit
    const fileB = new File(['xyz'], 'new.png', { type: 'image/png' })
    fireEvent.change(input, { target: { files: [fileB] } })
    expect(screen.queryByTestId('proof-duplicate-exact-error')).toBeNull()
    expect(screen.getByTestId('proof-photo-submit')).not.toBeDisabled()

    fireEvent.click(screen.getByTestId('proof-photo-submit'))
    await waitFor(() => {
      expect(screen.getByText('Đã lưu ảnh minh chứng.')).toBeTruthy()
    })
  })

  it('shows similar photo warning and re-submits with acknowledgeSimilarProof when user continues', async () => {
    const onSubmitPhoto = vi.fn()
      .mockRejectedValueOnce(
        new ApiClientError({
          status: 409,
          code: 'PROOF_SIMILAR_IMAGE',
          message: 'Similar proof',
          details: {
            integrityStatus: 'SIMILAR_PROOF',
            matchedReference: {
              executionId: 'exec-1',
              taskTitle: 'Đọc sách 20 phút',
              completedAt: '2026-12-01T08:00:00.000Z'
            }
          }
        })
      )
      .mockResolvedValueOnce({ ok: true })

    render(<ProofPhotoForm label="Check-in với ảnh" onSubmitPhoto={onSubmitPhoto} />)

    const input = screen.getByTestId('proof-photo-input') as HTMLInputElement
    const file = new File(['similar-bytes'], 'similar.jpg', { type: 'image/jpeg' })
    fireEvent.change(input, { target: { files: [file] } })

    fireEvent.click(screen.getByTestId('proof-photo-submit'))

    const warning = await screen.findByTestId('proof-similar-warning')
    expect(warning.textContent).toContain('Ảnh minh chứng có vẻ tương đồng')
    expect(warning.textContent).toContain('Đọc sách 20 phút')

    fireEvent.click(screen.getByTestId('proof-similar-continue-btn'))
    await waitFor(() => {
      expect(onSubmitPhoto).toHaveBeenCalledTimes(2)
      expect(onSubmitPhoto).toHaveBeenLastCalledWith(file, { acknowledgeSimilarProof: true })
    })
  })
})
