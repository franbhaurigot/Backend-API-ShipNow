import { Router } from 'express';
import {
  getDeliveries, getDelivery, getDeliveryTracking, createDelivery,
  updateDelivery, deleteDelivery, uploadDeliveryProof
} from '../controllers/Delivery.controller.js';
import { createUpload } from '../config/upload.js';

const router = Router();
const upload = createUpload('delivery-proofs');

router.get('/', getDeliveries);
router.get('/:id/tracking', getDeliveryTracking);
router.get('/:id', getDelivery);
router.post('/', createDelivery);
router.patch('/:id', updateDelivery);
router.delete('/:id', deleteDelivery);
router.post('/:id/proof', upload.single('file'), uploadDeliveryProof);

export default router;
