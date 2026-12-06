import { Test, TestingModule } from '@nestjs/testing';
import { BadGatewayException } from '@nestjs/common';
import { AuthService } from './auth.service';
import { PrismaService } from '../../prisma/prisma.service';
import { GatewayClientService } from '../../common/services/gateway-client.service';
import { EmailAlreadyExistsException } from '../../common/exceptions/email-already-exists.exception';
import {
  EMAIL_ALREADY_EXISTS_MESSAGE,
  ERROR_CODES,
  SystemRoleEnum,
} from '@reservas/shared';

describe('AuthService (Unit Tests)', () => {
  let authService: AuthService;
  let prismaService: jest.Mocked<any>;
  let gatewayClient: jest.Mocked<any>;

  beforeEach(async () => {
    prismaService = {
      user: {
        findUnique: jest.fn(),
        create: jest.fn(),
        delete: jest.fn(),
      },
      guest: {
        updateMany: jest.fn(),
      },
    };

    gatewayClient = {
      registerUser: jest.fn(),
      deleteUser: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: prismaService },
        { provide: GatewayClientService, useValue: gatewayClient },
      ],
    }).compile();

    authService = module.get<AuthService>(AuthService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('registerCustomer', () => {
    const registerDto = {
      fullName: 'Carlos Mendoza',
      email: 'carlos@example.com',
      phone: '+584121234567',
      password: 'Password123!',
    };

    it('debe registrar un comensal con éxito, llamar al Gateway y reclamar reservas previas', async () => {
      // 1. Simular que no existe el usuario
      prismaService.user.findUnique.mockResolvedValue(null);

      // 2. Simular creación local
      const mockCreatedUser = {
        id: 'usr-123',
        email: 'carlos@example.com',
        fullName: 'Carlos Mendoza',
        phone: '+584121234567',
        systemRole: 'CUSTOMER',
        createdAt: new Date('2026-10-24T00:00:00Z'),
      };
      prismaService.user.create.mockResolvedValue(mockCreatedUser);

      // 3. Simular Gateway exitoso
      gatewayClient.registerUser.mockResolvedValue({ success: true, gatewayUserId: 'usr-123' });

      // 4. Simular reclamo de 2 reservas previas de invitado
      prismaService.guest.updateMany.mockResolvedValue({ count: 2 });

      const result = await authService.registerCustomer(registerDto);

      expect(prismaService.user.findUnique).toHaveBeenCalledWith({
        where: { email: 'carlos@example.com' },
      });
      expect(prismaService.user.create).toHaveBeenCalled();
      expect(gatewayClient.registerUser).toHaveBeenCalledWith({
        id: expect.any(String),
        email: 'carlos@example.com',
        password: 'Password123!',
        fullName: 'Carlos Mendoza',
        role: 'user',
      });
      expect(prismaService.guest.updateMany).toHaveBeenCalledWith({
        where: { email: 'carlos@example.com', userId: null },
        data: { userId: 'usr-123' },
      });
      expect(result).toEqual({
        id: 'usr-123',
        email: 'carlos@example.com',
        fullName: 'Carlos Mendoza',
        systemRole: SystemRoleEnum.CUSTOMER,
        claimedReservationsCount: 2,
        createdAt: '2026-10-24T00:00:00.000Z',
      });
    });

    it('debe lanzar EmailAlreadyExistsException con código EMAIL_ALREADY_EXISTS si el correo ya está registrado', async () => {
      prismaService.user.findUnique.mockResolvedValue({ id: 'existing-id', email: 'carlos@example.com' });

      await expect(authService.registerCustomer(registerDto)).rejects.toThrow(
        EmailAlreadyExistsException
      );

      try {
        await authService.registerCustomer(registerDto);
      } catch (err) {
        const exception = err as EmailAlreadyExistsException;
        expect(exception.getResponse()).toEqual(
          expect.objectContaining({
            code: ERROR_CODES.EMAIL_ALREADY_EXISTS,
            message: EMAIL_ALREADY_EXISTS_MESSAGE,
          })
        );
      }

      expect(prismaService.user.create).not.toHaveBeenCalled();
      expect(gatewayClient.registerUser).not.toHaveBeenCalled();
    });

    it('debe ejecutar compensación local inmediata si el Gateway falla', async () => {
      prismaService.user.findUnique.mockResolvedValue(null);
      prismaService.user.create.mockResolvedValue({
        id: 'usr-fail',
        email: 'carlos@example.com',
        fullName: 'Carlos Mendoza',
        systemRole: 'CUSTOMER',
      });
      prismaService.user.delete.mockResolvedValue({ id: 'usr-fail' });

      // Simular fallo en Gateway
      gatewayClient.registerUser.mockRejectedValue(
        new BadGatewayException('Fallo de conexión con Gateway')
      );

      await expect(authService.registerCustomer(registerDto)).rejects.toThrow(BadGatewayException);

      // Verificar que se ejecutó la acción de compensación local
      expect(prismaService.user.delete).toHaveBeenCalledWith({
        where: { id: expect.any(String) },
      });
      // Verificar que no se procedió al reclamo de comensales
      expect(prismaService.guest.updateMany).not.toHaveBeenCalled();
    });
  });
});
