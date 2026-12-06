import {
  Injectable,
  Logger,
  BadGatewayException,
  BadRequestException,
  HttpException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EmailAlreadyExistsException } from '../exceptions/email-already-exists.exception';

const DUPLICATE_EMAIL_PATTERN =
  /email.*(exists|registered|taken|duplicat|existe|registrado)|(already exists|already registered|duplicate key|ya existe|ya se encuentra registrado)/i;

export interface IRegisterGatewayUserPayload {
  id: string;
  email: string;
  password: string;
  fullName: string;
  role?: string; // 'user' o 'admin' en el Gateway
}

@Injectable()
export class GatewayClientService {
  private readonly logger = new Logger(GatewayClientService.name);
  private readonly gatewayUrl: string;
  private readonly gatewaySecret: string;
  private readonly clientId: string;

  constructor(private readonly configService: ConfigService) {
    this.gatewayUrl = this.configService.get<string>('GATEWAY_URL') || 'http://localhost:8000';
    this.gatewaySecret = this.configService.get<string>('GATEWAY_SECRET') || 'gateway_shared_internal_secret_32_bytes_2026';
    this.clientId = this.configService.get<string>('GATEWAY_CLIENT_ID') || 'reservasmanager';
  }

  private getGatewayHeaders(): Record<string, string> {
    return {
      'Content-Type': 'application/json',
      'X-Client-Id': this.clientId,
      'X-Gateway-Secret': this.gatewaySecret,
    };
  }

  private handleGatewayErrorResponse(status: number, detail: string): never {
    this.logger.error(`Fallo de respuesta del Gateway (${status}): ${detail}`);

    if (status === 409 || (status === 400 && DUPLICATE_EMAIL_PATTERN.test(detail))) {
      throw new EmailAlreadyExistsException();
    }
    if (status === 400) {
      throw new BadRequestException(
        'Los datos o credenciales no cumplen con las políticas de seguridad requeridas (contraseña mínima de 8 caracteres, combinando letras y números).'
      );
    }
    throw new BadGatewayException('El servicio de autenticación no pudo procesar el registro.');
  }

  /**
   * Sincroniza y registra un usuario en el API Gateway centralizado (Go IdP)
   */
  async registerUser(payload: IRegisterGatewayUserPayload): Promise<{ success: boolean; gatewayUserId: string }> {
    const url = `${this.gatewayUrl}/auth/register`;
    this.logger.log(`Sincronizando credenciales de '${payload.email}' con API Gateway en ${url}`);

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: this.getGatewayHeaders(),
        body: JSON.stringify({
          id: payload.id,
          email: payload.email,
          password: payload.password,
          fullName: payload.fullName,
          client_id: this.clientId,
          role: payload.role || 'user',
        }),
      });

      if (!response.ok) {
        const errorBody = await response.json().catch(() => ({}));
        const detail =
          (errorBody as Record<string, unknown>).detail ||
          (errorBody as Record<string, unknown>).message ||
          response.statusText;
        this.handleGatewayErrorResponse(response.status, String(detail));
      }

      const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
      return {
        success: true,
        gatewayUserId: (data.id as string) || payload.id,
      };
    } catch (error) {
      if (error instanceof HttpException) throw error;
      const err = error as Error;
      this.logger.error(`Error de conexión con el API Gateway en ${url}: ${err.message}`, err.stack);
      throw new BadGatewayException('No fue posible conectar con el servicio de autenticación centralizado.');
    }
  }

  /**
   * Eliminación de contingencia o derecho al olvido en el Gateway
   */
  async deleteUser(userId: string): Promise<boolean> {
    const url = `${this.gatewayUrl}/auth/admin/users/${userId}`;
    this.logger.warn(`Ejecutando contingencia / borrado de usuario '${userId}' en Gateway: ${url}`);

    try {
      const response = await fetch(url, {
        method: 'DELETE',
        headers: this.getGatewayHeaders(),
      });

      return response.ok;
    } catch (error) {
      const err = error as Error;
      this.logger.error(`Error al intentar eliminar usuario en Gateway: ${err.message}`);
      return false;
    }
  }
}
