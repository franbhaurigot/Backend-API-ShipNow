import mongoose from 'mongoose';
import repo from '../repositories/Delivery.repository.js';
import { HttpError } from '../utils/HttpError.js';
import { ROLES, DELIVERY_STATUS } from '../constants/index.js';
import { getPagination, buildPagination } from '../utils/pagination.js';

class DeliveryService {
  async getAll(query) {
    const { page, limit, skip } = getPagination(query);
    const filters = {};
    if (query.status) {
      if (!Object.values(DELIVERY_STATUS).includes(query.status)) throw new HttpError(400, 'INVALID_DELIVERY_FILTER', 'status no es válido.');
      filters.status = query.status;
    }
    if (query.courier) {
      if (!mongoose.isValidObjectId(query.courier)) throw new HttpError(400, 'INVALID_DELIVERY_FILTER', 'courier debe ser un ID válido.');
      filters.courier = query.courier;
    }
    if (query.order) {
      if (!mongoose.isValidObjectId(query.order)) throw new HttpError(400, 'INVALID_DELIVERY_FILTER', 'order debe ser un ID válido.');
      filters.order = query.order;
    }
    const [data, total] = await Promise.all([repo.findAll({ skip, limit, filters }), repo.countAll(filters)]);
    return { data, pagination: buildPagination(page, limit, total) };
  }

  async getById(id) {
    if (!mongoose.isValidObjectId(id)) throw new HttpError(400, 'INVALID_DELIVERY_ID', 'El ID de la entrega no es válido.');
    const delivery = await repo.findById(id);
    if (!delivery) throw new HttpError(404, 'DELIVERY_NOT_FOUND', 'Entrega no encontrada.');
    return delivery;
  }

  async getTracking(id) {
    const delivery = await this.getById(id);
    return {
      deliveryId: delivery._id,
      status: delivery.status,
      order: delivery.order,
      courier: delivery.courier,
      proof: delivery.proof,
      createdAt: delivery.createdAt,
      updatedAt: delivery.updatedAt
    };
  }

  async create(data) {
    if (!data.order || !mongoose.isValidObjectId(data.order)) throw new HttpError(400, 'INVALID_DELIVERY', 'order es obligatorio y debe ser un ID válido.');
    if (!await repo.findOrderById(data.order)) throw new HttpError(404, 'ORDER_NOT_FOUND', 'El pedido asociado no existe.');
    if (data.courier) {
      if (!mongoose.isValidObjectId(data.courier)) throw new HttpError(400, 'INVALID_COURIER', 'El ID del repartidor no es válido.');
      const courier = await repo.findCourierById(data.courier);
      if (!courier || courier.role !== ROLES.COURIER) throw new HttpError(400, 'INVALID_COURIER', 'El repartidor debe existir y tener rol COURIER.');
    }
    return repo.create({ order: data.order, courier: data.courier || null, status: data.courier ? DELIVERY_STATUS.ASSIGNED : DELIVERY_STATUS.PENDING });
  }

  async update(id, data) {
    await this.getById(id);
    const updates = {};
    if (data.status !== undefined) {
      if (!Object.values(DELIVERY_STATUS).includes(data.status)) throw new HttpError(400, 'INVALID_DELIVERY_STATUS', 'Estado de entrega inválido.');
      updates.status = data.status;
    }
    if (data.courier !== undefined) {
      if (data.courier === null || data.courier === '') updates.courier = null;
      else {
        if (!mongoose.isValidObjectId(data.courier)) throw new HttpError(400, 'INVALID_COURIER', 'El ID del repartidor no es válido.');
        const courier = await repo.findCourierById(data.courier);
        if (!courier || courier.role !== ROLES.COURIER) throw new HttpError(400, 'INVALID_COURIER', 'El repartidor debe existir y tener rol COURIER.');
        updates.courier = data.courier;
      }
    }
    if (!Object.keys(updates).length) throw new HttpError(400, 'INVALID_DELIVERY_UPDATE', 'Debés indicar status o courier para actualizar.');
    return repo.update(id, updates);
  }

  async delete(id) {
    await this.getById(id);
    await repo.deleteById(id);
  }

  async addProof(id, file) {
    if (!file) throw new HttpError(400, 'FILE_REQUIRED', 'Debés adjuntar un archivo en el campo file.');
    await this.getById(id);
    return repo.addProof(id, { originalName: file.originalname, filename: file.filename, path: file.path, mimeType: file.mimetype, size: file.size });
  }
}
export default new DeliveryService();
