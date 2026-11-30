import {
  AppBar,
  Avatar,
  Box,
  IconButton,
  Menu,
  MenuItem,
  Toolbar,
  Tooltip,
  Typography,
  Chip,
} from '@mui/material';
import MenuIcon from '@mui/icons-material/Menu';
import LogoutIcon from '@mui/icons-material/Logout';
import AccountCircleIcon from '@mui/icons-material/AccountCircle';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import type { SSEConnectionState } from '../hooks/useExpenseSSE';
import { DRAWER_WIDTH } from './Sidebar';

interface HeaderProps {
  onMenuClick: () => void;
  sseConnectionState?: SSEConnectionState;
}

function sseTooltip(state: SSEConnectionState | undefined): string {
  if (state === 'connected') return 'Real-time updates active';
  if (state === 'connecting') return 'Connecting to real-time updates…';
  return 'Real-time updates disconnected';
}

function sseDotColour(state: SSEConnectionState | undefined): string {
  if (state === 'connected') return '#2e7d32';
  if (state === 'connecting') return '#f9a825';
  return '#c62828';
}

export default function Header({ onMenuClick, sseConnectionState }: HeaderProps) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);

  const initials = user
    ? user.name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2)
    : '?';

  const handleMenu = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleClose = () => setAnchorEl(null);

  const handleLogout = () => {
    handleClose();
    logout();
    navigate('/login');
  };

  return (
    <AppBar
      position="fixed"
      elevation={1}
      sx={{
        width: { md: `calc(100% - ${DRAWER_WIDTH}px)` },
        ml: { md: `${DRAWER_WIDTH}px` },
        bgcolor: 'background.paper',
        color: 'text.primary',
      }}
    >
      <Toolbar>
        {/* Mobile menu toggle */}
        <IconButton
          edge="start"
          color="inherit"
          aria-label="open menu"
          onClick={onMenuClick}
          sx={{ mr: 2, display: { md: 'none' } }}
        >
          <MenuIcon />
        </IconButton>

        <Box sx={{ flexGrow: 1 }} />

        {sseConnectionState !== undefined && (
          <Tooltip title={sseTooltip(sseConnectionState)}>
            <Box
              role="status"
              aria-label={sseTooltip(sseConnectionState)}
              sx={{
                width: 10,
                height: 10,
                borderRadius: '50%',
                bgcolor: sseDotColour(sseConnectionState),
                mr: 2,
                flexShrink: 0,
              }}
            />
          </Tooltip>
        )}

        {/* Role badge */}
        {user && (
          <Chip
            label={user.role}
            size="small"
            color={user.role === 'ADMIN' ? 'error' : 'default'}
            sx={{ mr: 2, fontWeight: 600 }}
          />
        )}

        {/* User avatar / menu */}
        <Tooltip title={user?.name ?? 'Account'}>
          <IconButton onClick={handleMenu} sx={{ p: 0.5 }}>
            <Avatar sx={{ width: 36, height: 36, bgcolor: 'primary.main', fontSize: 14 }}>
              {initials}
            </Avatar>
          </IconButton>
        </Tooltip>

        <Menu
          anchorEl={anchorEl}
          open={Boolean(anchorEl)}
          onClose={handleClose}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
          transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        >
          {user && (
            <MenuItem disabled sx={{ flexDirection: 'column', alignItems: 'flex-start' }}>
              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                {user.name}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {user.email}
              </Typography>
            </MenuItem>
          )}

          <MenuItem onClick={() => { handleClose(); navigate('/profile'); }}>
            <AccountCircleIcon fontSize="small" sx={{ mr: 1 }} />
            Profile
          </MenuItem>

          <MenuItem onClick={handleLogout}>
            <LogoutIcon fontSize="small" sx={{ mr: 1 }} />
            Sign Out
          </MenuItem>
        </Menu>
      </Toolbar>
    </AppBar>
  );
}
