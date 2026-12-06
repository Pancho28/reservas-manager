'use client';

import React from 'react';
import { IconButton, Tooltip } from '@mui/material';
import LightModeIcon from '@mui/icons-material/LightMode';
import DarkModeIcon from '@mui/icons-material/DarkMode';
import { useColorMode } from '@/context/ColorModeContext';

interface ThemeToggleProps {
  size?: 'small' | 'medium';
}

export function ThemeToggle({ size = 'medium' }: ThemeToggleProps) {
  const { mode, toggleColorMode } = useColorMode();
  const isDark = mode === 'dark';

  return (
    <Tooltip title={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}>
      <IconButton
        onClick={toggleColorMode}
        size={size}
        aria-label="alternar tema claro u oscuro"
        sx={{
          color: 'text.secondary',
          border: 1,
          borderColor: 'divider',
          bgcolor: 'action.hover',
          transition: 'all 0.2s ease',
          '&:hover': {
            bgcolor: 'action.selected',
            color: 'primary.main',
            transform: 'rotate(15deg)',
          },
        }}
      >
        {isDark ? (
          <LightModeIcon sx={{ fontSize: size === 'small' ? 18 : 20 }} />
        ) : (
          <DarkModeIcon sx={{ fontSize: size === 'small' ? 18 : 20 }} />
        )}
      </IconButton>
    </Tooltip>
  );
}
