import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import RegisterPage from './page';
import { useAuth } from '@/context/AuthContext';
import { EMAIL_ALREADY_EXISTS_MESSAGE, ERROR_CODES } from '@reservas/shared';

const mockPush = jest.fn();
const mockEnqueueSnackbar = jest.fn();
const mockRegisterUser = jest.fn();

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
}));

jest.mock('notistack', () => ({
  useSnackbar: () => ({ enqueueSnackbar: mockEnqueueSnackbar }),
}));

jest.mock('@/context/AuthContext', () => ({
  useAuth: jest.fn(),
}));

jest.mock('@/components/common/ThemeToggle', () => ({
  ThemeToggle: () => <div data-testid="theme-toggle" />,
}));

const mockUseAuth = useAuth as jest.MockedFunction<typeof useAuth>;

describe('RegisterPage - Manejo específico de correo duplicado', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, 'error').mockImplementation(() => {});

    mockUseAuth.mockReturnValue({
      registerUser: mockRegisterUser,
    } as unknown as ReturnType<typeof useAuth>);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('debe mostrar el mensaje específico de correo ya registrado en notistack y en el input email cuando un comensal repite el correo', async () => {
    mockRegisterUser.mockResolvedValueOnce({
      success: false,
      code: ERROR_CODES.EMAIL_ALREADY_EXISTS,
      error: EMAIL_ALREADY_EXISTS_MESSAGE,
    });

    render(<RegisterPage />);

    fireEvent.change(screen.getByPlaceholderText('Carlos Mendoza'), {
      target: { value: 'Carlos Mendoza' },
    });
    fireEvent.change(screen.getByPlaceholderText('ejemplo@correo.com'), {
      target: { value: 'carlos@correo.com' },
    });
    const passwordInputs = screen.getAllByPlaceholderText('••••••••••••');
    fireEvent.change(passwordInputs[0], { target: { value: 'Password123!' } });
    fireEvent.change(passwordInputs[1], { target: { value: 'Password123!' } });

    fireEvent.click(screen.getByRole('button', { name: /Crear Cuenta/i }));

    await waitFor(() => {
      expect(mockEnqueueSnackbar).toHaveBeenCalledWith(EMAIL_ALREADY_EXISTS_MESSAGE, {
        variant: 'error',
      });
    });

    expect(await screen.findByText(EMAIL_ALREADY_EXISTS_MESSAGE)).toBeInTheDocument();
    expect(mockPush).not.toHaveBeenCalled();
  });
});

