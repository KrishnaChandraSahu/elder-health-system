import { jest } from '@jest/globals';
import request from 'supertest';
import express from 'express';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import authRoutes from '../src/routes/authRoutes.js';
import apiRoutes from '../src/routes/apiRoutes.js';

let mongoServer;
const app = express();
app.use(express.json());
app.use('/auth', authRoutes);
app.use((req, _res, next) => {
  req.io = { emit: jest.fn() };
  next();
});
app.use('/api', apiRoutes);

beforeAll(async () => {
  process.env.JWT_SECRET = 'test_secret_key';
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

describe('Auth API Integration Tests', () => {
  it('should successfully register a new user', async () => {
    const res = await request(app).post('/auth/register').send({
      name: 'Test Administrator',
      email: 'admin@test.com',
      password: 'strongpassword',
      role: 'care_manager'
    });
    expect(res.statusCode).toBe(201);
    expect(res.body.user).toHaveProperty('id');
    expect(res.body.user.email).toBe('admin@test.com');
  });

  it('should prevent registration with invalid data length/type (Zod)', async () => {
    const res = await request(app).post('/auth/register').send({
      name: 'T', // less than 2
      email: 'notanemail', // invalid email
      password: '123', // less than 6
      role: 'Super Admin' // invalid role
    });
    expect(res.statusCode).toBe(400);
    expect(res.body.message).toBe('Validation error');
  });
});

describe('Role-based access integration tests', () => {
  let careManagerToken;
  let parentToken;
  let childToken;
  let parentUserId;
  let createdHealthId;

  beforeAll(async () => {
    await request(app).post('/auth/register').send({
      name: 'Care Manager',
      email: 'care@test.com',
      password: 'strongpassword',
      role: 'care_manager',
    });
    await request(app).post('/auth/register').send({
      name: 'Parent User',
      email: 'parent@test.com',
      password: 'strongpassword',
      role: 'parent',
    });
    await request(app).post('/auth/register').send({
      name: 'Child User',
      email: 'child@test.com',
      password: 'strongpassword',
      role: 'child',
    });

    const careLogin = await request(app).post('/auth/login').send({
      email: 'care@test.com',
      password: 'strongpassword',
    });
    const parentLogin = await request(app).post('/auth/login').send({
      email: 'parent@test.com',
      password: 'strongpassword',
    });
    const childLogin = await request(app).post('/auth/login').send({
      email: 'child@test.com',
      password: 'strongpassword',
    });

    careManagerToken = careLogin.body.token;
    parentToken = parentLogin.body.token;
    childToken = childLogin.body.token;
    parentUserId = parentLogin.body.user.id;
  });

  it('should allow care manager to add health data', async () => {
    const res = await request(app)
      .post('/api/health')
      .set('Authorization', `Bearer ${careManagerToken}`)
      .send({
        patientId: parentUserId,
        heartRate: 75,
        oxygen: 97,
        bpSystolic: 122,
        bpDiastolic: 82,
      });

    expect(res.statusCode).toBe(201);
    expect(res.body.record).toHaveProperty('_id');
    createdHealthId = res.body.record._id;
  });

  it('should reject child from adding health data', async () => {
    const res = await request(app)
      .post('/api/health')
      .set('Authorization', `Bearer ${childToken}`)
      .send({
        patientId: parentUserId,
        heartRate: 80,
        oxygen: 96,
        bpSystolic: 120,
        bpDiastolic: 80,
      });

    expect(res.statusCode).toBe(403);
    expect(res.body.message).toMatch(/insufficient permissions/i);
  });

  it('should allow care manager to update and delete health data', async () => {
    const updateRes = await request(app)
      .put(`/api/health/${createdHealthId}`)
      .set('Authorization', `Bearer ${careManagerToken}`)
      .send({
        heartRate: 88,
        oxygen: 95,
        bpSystolic: 130,
        bpDiastolic: 85,
      });

    expect(updateRes.statusCode).toBe(200);
    expect(updateRes.body.record.heartRate).toBe(88);

    const deleteRes = await request(app)
      .delete(`/api/health/${createdHealthId}`)
      .set('Authorization', `Bearer ${careManagerToken}`);

    expect(deleteRes.statusCode).toBe(200);
    expect(deleteRes.body.message).toMatch(/deleted/i);
  });

  it('should allow parent emergency alert and child read-only history access', async () => {
    const emergencyRes = await request(app)
      .post('/api/alerts/emergency')
      .set('Authorization', `Bearer ${parentToken}`)
      .send({ patientId: parentUserId });
    expect(emergencyRes.statusCode).toBe(201);

    const historyRes = await request(app)
      .get(`/api/patient/${parentUserId}`)
      .set('Authorization', `Bearer ${childToken}`);
    expect(historyRes.statusCode).toBe(200);
    expect(Array.isArray(historyRes.body)).toBe(true);
  });
});
