import { Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { GatewayClientService } from '../../common/services/gateway-client.service';
import { EmailAlreadyExistsException } from '../../common/exceptions/email-already-exists.exception';
import { RegisterCustomerDto } from './dto/register-customer.dto';
import { IRegisterCustomerResponse, SystemRoleEnum } from '@reservas/shared';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly gatewayClient: GatewayClientService
  ) {}

  private async syncWithGatewayAndCompensate(
    userId: string,
    email: string,
    password: string,
    fullName: string,
    role = 'user'
  ): Promise<void> {
    try {
      await this.gatewayClient.registerUser({ id: userId, email, password, fullName, role });
    } catch (gatewayError) {
      this.logger.error(`Fallo al sincronizar con Gateway. Ejecutando compensación local para usuario '${userId}'`);
      await this.prisma.user.delete({ where: { id: userId } }).catch((cleanupErr) => {
        this.logger.error(`Error durante compensación local de usuario '${userId}': ${cleanupErr.message}`);
      });
      throw gatewayError;
    }
  }

  private async claimGuestReservations(email: string, userId: string): Promise<number> {
    const claimResult = await this.prisma.guest.updateMany({
      where: { email, userId: null },
      data: { userId },
    });
    return claimResult.count;
  }

  /**
   * Registro público de comensales (CUSTOMER).
   * Genera UUIDv4 en backend, persiste en PostgreSQL primero,
   * sincroniza con el API Gateway IdP, compensa localmente si falla,
   * y consolida atómicamente reservas previas registradas como GUEST.
   */
  async registerCustomer(dto: RegisterCustomerDto): Promise<IRegisterCustomerResponse> {
    const normalizedEmail = dto.email.trim().toLowerCase();

    const existingUser = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
    });
    if (existingUser) {
      throw new EmailAlreadyExistsException();
    }

    const userId = randomUUID();
    const user = await this.prisma.user.create({
      data: {
        id: userId,
        email: normalizedEmail,
        fullName: dto.fullName.trim(),
        phone: dto.phone?.trim() || null,
        systemRole: SystemRoleEnum.CUSTOMER,
      },
    });

    await this.syncWithGatewayAndCompensate(userId, normalizedEmail, dto.password, dto.fullName.trim());
    const claimedCount = await this.claimGuestReservations(normalizedEmail, user.id);

    this.logger.log(`Comensal '${user.email}' registrado exitosamente (${claimedCount} reservas previas reclamadas).`);

    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      systemRole: SystemRoleEnum.CUSTOMER,
      claimedReservationsCount: claimedCount,
      createdAt: user.createdAt.toISOString(),
    };
  }
}
