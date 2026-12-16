import { expect } from 'chai';
import request from 'supertest';
import mongoose from 'mongoose';
import fs from 'node:fs/promises';
import { MongoMemoryServer } from 'mongodb-memory-server';
import app from '../src/app.js';
import User from '../src/models/User.model.js';
import Product from '../src/models/Product.model.js';
import Order from '../src/models/Order.model.js';
import Delivery from '../src/models/Delivery.model.js';
import { ROLES, DELIVERY_STATUS } from '../src/constants/index.js';

describe('ShipNow API - entregas y archivos', function () {
  this.timeout(60000);
  let mongo;
  let user;
  let courier;
  let product;
  let order;
  let delivery;
  const uploadedPaths = [];

  before(async () => {
    mongo = await MongoMemoryServer.create();
    await mongoose.connect(mongo.getUri());
  });

  beforeEach(async () => {
    await Promise.all([User.deleteMany({}), Product.deleteMany({}), Order.deleteMany({}), Delivery.deleteMany({})]);
    user = await User.create({ name: 'Usuario Upload', email: 'upload-user@test.com', password: 'Test1234!', role: ROLES.USER });
    courier = await User.create({ name: 'Repartidor Upload', email: 'upload-courier@test.com', password: 'Test1234!', role: ROLES.COURIER });
    product = await Product.create({ name: 'Producto Upload', price: 100, stock: 5 });
    order = await Order.create({
      code: `UPLOAD-${new mongoose.Types.ObjectId()}`,
      user: user._id,
      items: [{ product: product._id, quantity: 1, unitPrice: 100 }],
      total: 100,
      destination: 'Destino de prueba'
    });
    delivery = await Delivery.create({ order: order._id, courier: courier._id, status: DELIVERY_STATUS.ASSIGNED });
  });

  afterEach(async () => {
    await Promise.all(uploadedPaths.splice(0).map((file) => fs.rm(file, { force: true }).catch(() => {})));
  });

  after(async () => {
    await mongoose.disconnect();
    await mongo.stop();
  });

  it('crea una entrega y permite consultar su tracking', async () => {
    const anotherOrder = await Order.create({
      code: `TRACK-${new mongoose.Types.ObjectId()}`,
      user: user._id,
      items: [{ product: product._id, quantity: 1, unitPrice: 100 }],
      total: 100,
      destination: 'Otra dirección'
    });
    const created = await request(app).post('/api/deliveries').send({ order: anotherOrder.id, courier: courier.id });
    expect(created.status).to.equal(201);
    expect(created.body.data.status).to.equal(DELIVERY_STATUS.ASSIGNED);

    const tracking = await request(app).get(`/api/deliveries/${created.body.data._id}/tracking`);
    expect(tracking.status).to.equal(200);
    expect(tracking.body.data.status).to.equal(DELIVERY_STATUS.ASSIGNED);
    expect(tracking.body.data.order).to.exist;
  });

  it('actualiza y elimina una entrega', async () => {
    const updated = await request(app).patch(`/api/deliveries/${delivery.id}`).send({ status: DELIVERY_STATUS.IN_PROGRESS });
    expect(updated.status).to.equal(200);
    expect(updated.body.data.status).to.equal(DELIVERY_STATUS.IN_PROGRESS);

    const removed = await request(app).delete(`/api/deliveries/${delivery.id}`);
    expect(removed.status).to.equal(200);
    expect(await Delivery.findById(delivery.id)).to.equal(null);
  });

  it('sube correctamente un documento de usuario y persiste sus metadatos', async () => {
    const response = await request(app)
      .post(`/api/users/${user.id}/documents`)
      .field('documentType', 'ID')
      .attach('file', Buffer.from('%PDF-1.4 test document'), { filename: 'identidad.pdf', contentType: 'application/pdf' });
    expect(response.status).to.equal(201);
    expect(response.body.data.documents).to.have.length(1);
    expect(response.body.data.documents[0].mimeType).to.equal('application/pdf');
    uploadedPaths.push(response.body.data.documents[0].path);
  });

  it('rechaza una carga sin archivo', async () => {
    const response = await request(app).post(`/api/users/${user.id}/documents`).field('documentType', 'ID');
    expect(response.status).to.equal(400);
    expect(response.body.error.code).to.equal('FILE_REQUIRED');
  });

  it('rechaza un tipo de archivo no permitido', async () => {
    const response = await request(app)
      .post(`/api/users/${user.id}/documents`)
      .field('documentType', 'ID')
      .attach('file', Buffer.from('plain text'), { filename: 'archivo.txt', contentType: 'text/plain' });
    expect(response.status).to.equal(400);
    expect(response.body.error.code).to.equal('INVALID_FILE_TYPE');
  });

  it('rechaza archivos que superan los 5 MB', async () => {
    const response = await request(app)
      .post(`/api/users/${user.id}/documents`)
      .field('documentType', 'ID')
      .attach('file', Buffer.alloc(5 * 1024 * 1024 + 1), { filename: 'grande.pdf', contentType: 'application/pdf' });
    expect(response.status).to.equal(413);
    expect(response.body.error.code).to.equal('FILE_TOO_LARGE');
  });

  it('sube un comprobante de entrega', async () => {
    const response = await request(app)
      .post(`/api/deliveries/${delivery.id}/proof`)
      .attach('file', Buffer.from('%PDF-1.4 proof'), { filename: 'comprobante.pdf', contentType: 'application/pdf' });
    expect(response.status).to.equal(201);
    expect(response.body.data.proof.mimeType).to.equal('application/pdf');
    uploadedPaths.push(response.body.data.proof.path);
  });
});
