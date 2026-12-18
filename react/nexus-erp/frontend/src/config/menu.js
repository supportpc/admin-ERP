// Sidebar menu. Each item: label, to (route), icon (lucide component), optional badge key.
import {
  LayoutDashboard, Mail, BarChart3, FileText, Wallet, Receipt, ShoppingCart, Landmark, Users, Target, Handshake, LifeBuoy,
  Contact, Building2, Award, CalendarCheck, Plane, BadgeIndianRupee, Package, Tags, Warehouse, Truck, ArrowLeftRight,
  Files, Newspaper, Image, CircleHelp, Quote, Images, Percent, Coins, Ruler, CreditCard, UserCog, ShieldCheck, History, Settings,
} from 'lucide-react';

export const MENU = [
  { section: 'Overview', items: [
    { label: 'Dashboard', to: '/', icon: LayoutDashboard },
    { label: 'Mailbox', to: '/mail', icon: Mail, badge: 'mail' },
    { label: 'BI & Reports', to: '/reports', icon: BarChart3 },
  ] },
  { section: 'Finance · ERP', items: [
    { label: 'Invoices', to: '/invoices', icon: FileText },
    { label: 'Payments', to: '/m/payments', icon: Wallet },
    { label: 'Expenses', to: '/m/expenses', icon: Receipt },
    { label: 'Purchase Orders', to: '/m/purchase_orders', icon: ShoppingCart },
    { label: 'Chart of Accounts', to: '/m/accounts', icon: Landmark },
  ] },
  { section: 'Sales · CRM', items: [
    { label: 'Customers', to: '/m/customers', icon: Users },
    { label: 'Leads', to: '/m/leads', icon: Target },
    { label: 'Deals', to: '/m/deals', icon: Handshake },
    { label: 'Support Tickets', to: '/m/tickets', icon: LifeBuoy },
  ] },
  { section: 'HR · Payroll', items: [
    { label: 'Employees', to: '/m/employees', icon: Contact },
    { label: 'Departments', to: '/m/departments', icon: Building2 },
    { label: 'Designations', to: '/m/designations', icon: Award },
    { label: 'Attendance', to: '/m/attendance', icon: CalendarCheck },
    { label: 'Leaves', to: '/m/leaves', icon: Plane },
    { label: 'Payroll', to: '/m/payroll', icon: BadgeIndianRupee },
  ] },
  { section: 'Supply Chain', items: [
    { label: 'Products', to: '/m/products', icon: Package },
    { label: 'Categories', to: '/m/categories', icon: Tags },
    { label: 'Warehouses', to: '/m/warehouses', icon: Warehouse },
    { label: 'Suppliers', to: '/m/suppliers', icon: Truck },
    { label: 'Stock Movements', to: '/m/stock_movements', icon: ArrowLeftRight },
  ] },
  { section: 'Website CMS', items: [
    { label: 'Pages', to: '/m/pages', icon: Files },
    { label: 'Blog Posts', to: '/m/posts', icon: Newspaper },
    { label: 'Banners', to: '/m/banners', icon: Image },
    { label: 'FAQs', to: '/m/faqs', icon: CircleHelp },
    { label: 'Testimonials', to: '/m/testimonials', icon: Quote },
    { label: 'Media Library', to: '/m/media', icon: Images },
  ] },
  { section: 'Masters', items: [
    { label: 'Tax Rates', to: '/m/taxes', icon: Percent },
    { label: 'Currencies', to: '/m/currencies', icon: Coins },
    { label: 'Units', to: '/m/units', icon: Ruler },
    { label: 'Payment Modes', to: '/m/payment_modes', icon: CreditCard },
  ] },
  { section: 'Administration', items: [
    { label: 'Users', to: '/m/users', icon: UserCog },
    { label: 'Roles', to: '/m/roles', icon: ShieldCheck },
    { label: 'Activity Logs', to: '/m/activity_logs', icon: History },
    { label: 'Settings', to: '/settings', icon: Settings },
  ] },
];

export const ALL_MENU_ITEMS = MENU.flatMap((s) => s.items.map((i) => ({ ...i, section: s.section })));
