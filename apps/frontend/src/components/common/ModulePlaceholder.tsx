'use client';

import React from 'react';
import Link from 'next/link';
import {
  Box,
  Card,
  CardContent,
  Typography,
  Chip,
  Button,
  Stack,
} from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import ConstructionIcon from '@mui/icons-material/Construction';

interface ModulePlaceholderProps {
  title: string;
  moduleBadge: string;
  description: string;
  icon?: React.ReactNode;
  backUrl?: string;
  features?: string[];
}

export function ModulePlaceholder({
  title,
  moduleBadge,
  description,
  icon,
  backUrl = '/admin/usuarios',
  features = [],
}: ModulePlaceholderProps) {
  return (
    <Box sx={{ py: 4, px: { xs: 1, sm: 3 }, maxWidth: 900, mx: 'auto' }}>
      <Card
        sx={{
          bgcolor: 'background.paper',
          backdropFilter: 'blur(16px)',
          border: 1,
          borderColor: 'divider',
          boxShadow: 4,
          borderRadius: 4,
          p: { xs: 2, sm: 4 },
        }}
      >
        <CardContent>
          <Stack spacing={3} alignItems="center" textAlign="center">
            {/* Icon Circle */}
            <Box
              sx={{
                width: 72,
                height: 72,
                borderRadius: '50%',
                bgcolor: 'action.hover',
                border: 1,
                borderColor: 'primary.main',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'primary.main',
              }}
            >
              {icon || <ConstructionIcon sx={{ fontSize: 40 }} />}
            </Box>

            {/* Badge & Title */}
            <Box>
              <Chip
                label={moduleBadge}
                color="primary"
                variant="outlined"
                size="small"
                sx={{ mb: 1.5, fontWeight: 600, letterSpacing: '0.05em' }}
              />
              <Typography variant="h4" sx={{ fontWeight: 700, mb: 1 }}>
                {title}
              </Typography>
              <Typography variant="body1" sx={{ color: 'text.secondary', maxWidth: 650, mx: 'auto' }}>
                {description}
              </Typography>
            </Box>

            {/* Features preview */}
            {features.length > 0 && (
              <Box
                sx={{
                  width: '100%',
                  p: 3,
                  borderRadius: 3,
                  bgcolor: 'action.hover',
                  border: 1,
                  borderColor: 'divider',
                  textAlign: 'left',
                }}
              >
                <Typography variant="subtitle2" sx={{ fontWeight: 600, color: 'text.primary', mb: 1.5 }}>
                  Alcance contemplado en la especificación técnica (SPEC.md):
                </Typography>
                <Stack spacing={1}>
                  {features.map((feat, index) => (
                    <Typography key={index} variant="body2" sx={{ color: 'text.secondary', display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Box component="span" sx={{ width: 6, height: 6, borderRadius: '50%', backgroundColor: 'primary.main' }} />
                      {feat}
                    </Typography>
                  ))}
                </Stack>
              </Box>
            )}

            {/* Navigation back */}
            <Button
              component={Link}
              href={backUrl}
              variant="outlined"
              startIcon={<ArrowBackIcon />}
              sx={{ mt: 2 }}
            >
              Ir a Gestión de Usuarios
            </Button>
          </Stack>
        </CardContent>
      </Card>
    </Box>
  );
}
