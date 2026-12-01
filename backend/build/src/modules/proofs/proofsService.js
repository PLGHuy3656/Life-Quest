import { avatarPath, PRIVATE_PROVIDER } from "../media/mediaStorageAdapter.js";
import { evaluateProofIntegrity } from "../media/proofIntegrityService.js";
import prisma from "../../config/database.js";
import { proofsRepository } from "./proofsRepository.js";
import { executionsRepository } from "../executions/executionsRepository.js";
import { formatOccurrenceDateKey, HABIT_TIMEZONE } from "../schedules/occurrencePolicy.js";
import ApiError from "../../common/errors/ApiError.js";

// Lấy danh sách Proof hợp lệ của một Execution
const getProofsByExecutionId = async (userId, executionId) => {
  const execution = await executionsRepository.findExecutionById(executionId);
  if (!execution) {
    throw new ApiError(404, 'Execution not found', 'EXECUTION_NOT_FOUND');
  }
  if (execution.userId !== userId) {
    throw new ApiError(403, 'You do not have permission to view proofs for this execution', 'EXECUTION_ACCESS_DENIED');
  }
  const proofs = await proofsRepository.findProofsByExecutionId(executionId);
  const valid = await proofsRepository.findValidPhoto(executionId, userId);
  let validIntegrity = null;
  if (valid && execution.status === 'IN_PROGRESS' && valid.media.contentSha256) {
    validIntegrity = await evaluateProofIntegrity(prisma, {
      userId,
      executionId,
      contentSha256: valid.media.contentSha256,
      normalizedSha256: valid.media.normalizedSha256,
      perceptualHash: valid.media.perceptualHash
    });
  }
  const occurrence = execution.schedule?.scheduleType === 'RECURRING' ? execution.scheduledAt ?? execution.startedAt ?? execution.completedAt : execution.completedAt ?? execution.scheduledAt ?? execution.startedAt;
  return proofs.map(proof => ({
    id: proof.id,
    executionId: proof.executionId,
    mediaId: proof.mediaId,
    businessDate: occurrence ? formatOccurrenceDateKey(occurrence, HABIT_TIMEZONE) : null,
    status: execution.status,
    taskTitle: execution.quest.title,
    isHabit: execution.schedule?.scheduleType === 'RECURRING',
    completedAt: execution.completedAt ?? null,
    visibility: proof.visibility,
    createdAt: proof.createdAt,
    url: proof.id === valid?.id ? avatarPath(proof.mediaId) : null,
    ...(proof.id === valid?.id && validIntegrity ? {
      integrity: validIntegrity
    } : {})
  }));
};

// Tạo mới Proof cho Execution
const createProof = () => {
  throw new ApiError(400, 'Upload photo bytes to the execution photo endpoint', 'PROOF_UPLOAD_REQUIRED');
};

// Xóa mềm Proof
const deleteProof = async (userId, proofId) => {
  const proof = await proofsRepository.findProofById(proofId);
  if (!proof || proof.deletedAt) {
    throw new ApiError(404, 'Proof not found', 'PROOF_NOT_FOUND');
  }
  if (proof.execution.userId !== userId) {
    throw new ApiError(403, 'You do not have permission to delete this proof', 'PROOF_ACCESS_DENIED');
  }
  if (proof.media.storageProvider === PRIVATE_PROVIDER) {
    throw new ApiError(409, 'Managed evidence is retained with its execution', 'PROOF_RETAINED');
  }
  return await proofsRepository.softDeleteProof(proofId);
};

// Chia sẻ / cập nhật chế độ hiển thị Proof
const shareProof = async (userId, proofId, visibility) => {
  const proof = await proofsRepository.findProofById(proofId);
  if (!proof || proof.deletedAt) {
    throw new ApiError(404, 'Proof not found', 'PROOF_NOT_FOUND');
  }
  if (proof.execution.userId !== userId) {
    throw new ApiError(403, 'You do not have permission to share this proof', 'PROOF_ACCESS_DENIED');
  }
  if (proof.media.storageProvider === PRIVATE_PROVIDER) {
    throw new ApiError(409, 'Execution photos remain private', 'PROOF_PRIVATE');
  }
  return await proofsRepository.updateProofVisibility(proofId, visibility);
};
export const proofsService = {
  getProofsByExecutionId,
  createProof,
  deleteProof,
  shareProof
};