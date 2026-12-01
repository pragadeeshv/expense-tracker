import { NavLink, useLocation } from 'react-router-dom';
import {
  Drawer,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Toolbar,
  Typography,
  Divider,
  Box,
} from '@mui/material';
import DashboardIcon from '@mui/icons-material/Dashboard';
import ReceiptIcon from '@mui/icons-material/Receipt';
import AddCircleOutlineIcon from '@mui/icons-material/AddCircleOutlined';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutlined';
import PeopleIcon from '@mui/icons-material/People';
import { useAuth } from '../hooks/useAuth';

export const DRAWER_WIDTH = 240;

interface NavItem {
  label: string;
  to: string;
  icon: React.ReactNode;
  adminOnly?: boolean;
}

const navItems: NavItem[] = [
  { label: 'Dashboard', to: '/dashboard', icon: <DashboardIcon /> },
  { label: 'Expenses', to: '/expenses', icon: <ReceiptIcon /> },
  { label: 'New Expense', to: '/expenses/new', icon: <AddCircleOutlineIcon /> },
  { label: 'Approval Queue', to: '/admin/approvals', icon: <CheckCircleOutlineIcon />, adminOnly: true },
  { label: 'User Management', to: '/admin/users', icon: <PeopleIcon />, adminOnly: true },
];

interface SidebarProps {
  mobileOpen: boolean;
  onClose: () => void;
}

/** True when `pathname` is `to` itself or a page beneath it (e.g. /expenses/42). */
function matches(pathname: string, to: string): boolean {
  return pathname === to || pathname.startsWith(`${to}/`);
}

/**
 * The nav item to highlight: the most specific match, so /expenses/new selects
 * "New Expense" rather than both it and "Expenses".
 */
export function activeNavPath(pathname: string, paths: string[]): string | undefined {
  return paths
    .filter((to) => matches(pathname, to))
    .sort((a, b) => b.length - a.length)[0];
}

function SidebarContent() {
  const { isAdmin } = useAuth();
  const location = useLocation();

  const visible = navItems.filter((item) => !item.adminOnly || isAdmin);
  const activePath = activeNavPath(location.pathname, visible.map((item) => item.to));

  return (
    <>
      <Toolbar sx={{ px: 2 }}>
        <Typography variant="h6" sx={{ fontWeight: 700 }} color="primary">
          ExpenseTracker
        </Typography>
      </Toolbar>
      <Divider />
      <List sx={{ px: 1, pt: 1 }}>
        {visible.map((item) => {
          const active = item.to === activePath;
          return (
            <ListItemButton
              key={item.to}
              component={NavLink}
              to={item.to}
              selected={active}
              sx={{
                borderRadius: 1,
                mb: 0.5,
                '&.Mui-selected': {
                  bgcolor: 'primary.light',
                  color: 'primary.contrastText',
                  '& .MuiListItemIcon-root': { color: 'primary.contrastText' },
                },
                // Keep white text readable on hover/focus: stay on a solid,
                // slightly darker blue instead of MUI's pale hover tint.
                '&.Mui-selected:hover, &.Mui-selected.Mui-focusVisible': {
                  bgcolor: 'primary.main',
                },
              }}
            >
              <ListItemIcon sx={{ minWidth: 36 }}>{item.icon}</ListItemIcon>
              <ListItemText primary={item.label} />
            </ListItemButton>
          );
        })}
      </List>

      {isAdmin && (
        <Box sx={{ px: 2, py: 1 }}>
          <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, letterSpacing: 0.5 }}>
            ADMIN
          </Typography>
        </Box>
      )}
    </>
  );
}

export default function Sidebar({ mobileOpen, onClose }: SidebarProps) {
  return (
    <Box component="nav" sx={{ width: { md: DRAWER_WIDTH }, flexShrink: { md: 0 } }}>
      {/* Mobile drawer */}
      <Drawer
        variant="temporary"
        open={mobileOpen}
        onClose={onClose}
        ModalProps={{ keepMounted: true }}
        sx={{
          display: { xs: 'block', md: 'none' },
          '& .MuiDrawer-paper': { width: DRAWER_WIDTH },
        }}
      >
        <SidebarContent />
      </Drawer>

      {/* Desktop drawer */}
      <Drawer
        variant="permanent"
        sx={{
          display: { xs: 'none', md: 'block' },
          '& .MuiDrawer-paper': { width: DRAWER_WIDTH, boxSizing: 'border-box' },
        }}
        open
      >
        <SidebarContent />
      </Drawer>
    </Box>
  );
}
