import service from '../services/Delivery.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getDeliveries = asyncHandler(async (req, res) => res.json({ success: true, ...await service.getAll(req.query) }));
export const getDelivery = asyncHandler(async (req, res) => res.json({ success: true, data: await service.getById(req.params.id) }));
export const getDeliveryTracking = asyncHandler(async (req, res) => res.json({ success: true, data: await service.getTracking(req.params.id) }));
export const createDelivery = asyncHandler(async (req, res) => res.status(201).json({ success: true, data: await service.create(req.body) }));
export const updateDelivery = asyncHandler(async (req, res) => res.json({ success: true, data: await service.update(req.params.id, req.body) }));
export const deleteDelivery = asyncHandler(async (req, res) => {
  await service.delete(req.params.id);
  res.json({ success: true, message: 'Entrega eliminada correctamente.' });
});
export const uploadDeliveryProof = asyncHandler(async (req, res) => res.status(201).json({ success: true, data: await service.addProof(req.params.id, req.file) }));
