'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import { useStore } from '@/lib/store';
import {
  ShoppingCart,
  Plus,
  Minus,
  Trash2,
  Search,
  X,
  Check,
  Clock,
  User,
  MapPin,
  Package,
  Ban,
  Printer,
  DollarSign,
  Percent,
  TrendingUp,
  Filter,
  Calendar,
  BarChart3,
  RefreshCw,
  Keyboard,
  Image as ImageIcon,
} from 'lucide-react';
import api from '@/lib/api';

interface Branch {
  id: string;
  name: string;
  address: string;
  isActive: boolean;
}

interface Contact {
  id: string;
  name: string;
  lastName?: string;
  phone: string;
  city?: string;
}

interface Category {
  id: string;
  name: string;
  parent?: Category;
}

interface Product {
  id: string;
  name: string;
  price: number;
  stock: number;
  description: string;
  images?: string[];
  category?: Category;
}

interface CartItem {
  productId: string;
  product: Product;
  quantity: number;
  unitPrice: number;
  discount: number;
  subtotal: number;
}

interface Order {
  id: string;
  branchId: string;
  userId?: string;
  agentId?: string;
  agent?: {
    id: string;
    name: string;
  } | null;
  status: string;
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  notes?: string;
  createdAt: string;
  branch?: Branch;
  user?: Contact;
  items?: OrderItem[];
}

interface OrderItem {
  id: string;
  productId: string;
  quantity: number;
  unitPrice: number;
  discount: number;
  subtotal: number;
  product?: Product;
}

interface DailyStats {
  totalSales: number;
  totalOrders: number;
  averageTicket: number;
  completedOrders: number;
}

type ViewMode = 'pos' | 'list';
type DiscountType = 'amount' | 'percent';

export default function OrdersPage() {
  const [viewMode, setViewMode] = useState<ViewMode>('pos');
  const [branches, setBranches] = useState<Branch[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [selectedBranch, setSelectedBranch] = useState<string>('');
  const [selectedContact, setSelectedContact] = useState<string>('');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategoryId, setFilterCategoryId] = useState<string>('');
  const [categories, setCategories] = useState<Category[]>([]);
  const [discount, setDiscount] = useState<number>(0);
  const [discountType, setDiscountType] = useState<DiscountType>('amount');
  const [tax, setTax] = useState<number>(0);
  const [taxPercent, setTaxPercent] = useState<number>(0);
  const [notes, setNotes] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [dailyStats, setDailyStats] = useState<DailyStats | null>(null);
  const [showKeyboardShortcuts, setShowKeyboardShortcuts] = useState(false);
  const [orderFilters, setOrderFilters] = useState({
    status: '',
    branchId: '',
    startDate: '',
    endDate: '',
  });
  const [contactSearchQuery, setContactSearchQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement>(null);

  const { socket } = useStore();

  useEffect(() => {
    loadBranches();
    loadContacts();
    loadProducts();
    loadCategories();
    loadDailyStats();
    if (viewMode === 'list') {
      loadOrders();
    }
  }, [viewMode]);

  useEffect(() => {
    if (viewMode === 'list') {
      loadOrders();
    }
  }, [orderFilters]);

  // Listen for new orders via WebSocket
  useEffect(() => {
    if (!socket) return;

    const handleNewOrder = (order: any) => {
      if (viewMode === 'list') {
        loadOrders();
        loadDailyStats();
      }
    };

    socket.on('new_order', handleNewOrder);

    return () => {
      socket.off('new_order', handleNewOrder);
    };
  }, [socket, viewMode]);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyPress = (e: KeyboardEvent) => {
      // Focus search on Ctrl/Cmd + K
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
      // Clear cart on Escape
      if (e.key === 'Escape' && cart.length > 0 && viewMode === 'pos') {
        if (confirm('¿Limpiar el carrito?')) {
          clearCart();
        }
      }
    };

    window.addEventListener('keydown', handleKeyPress);
    return () => window.removeEventListener('keydown', handleKeyPress);
  }, [cart, viewMode]);

  // Auto-calculate tax when taxPercent changes
  useEffect(() => {
    const { subtotal } = calculateTotals();
    if (taxPercent > 0) {
      setTax((subtotal - (discountType === 'percent' ? (subtotal * discount) / 100 : discount)) * (taxPercent / 100));
    } else {
      setTax(0);
    }
  }, [taxPercent, discount, discountType]);

  const loadBranches = async () => {
    try {
      const response = await api.get('/branches?activeOnly=true');
      setBranches(response.data);
      if (response.data.length > 0 && !selectedBranch) {
        setSelectedBranch(response.data[0].id);
      }
    } catch (error) {
      console.error('Error loading branches:', error);
    }
  };

  const loadContacts = async () => {
    try {
      const response = await api.get('/contacts');
      setContacts(response.data);
    } catch (error) {
      console.error('Error loading contacts:', error);
    }
  };

  const loadProducts = async () => {
    try {
      const params = new URLSearchParams();
      if (filterCategoryId) params.append('categoryId', filterCategoryId);

      const url = params.toString() ? `/products?${params.toString()}` : '/products';
      const response = await api.get(url);
      setProducts(response.data);
    } catch (error) {
      console.error('Error loading products:', error);
    }
  };

  const loadCategories = async () => {
    try {
      const response = await api.get('/categories/flat');
      setCategories(response.data);
    } catch (error) {
      console.error('Error loading categories:', error);
    }
  };

  const loadOrders = async () => {
    try {
      const params = new URLSearchParams();
      if (orderFilters.status) params.append('status', orderFilters.status);
      if (orderFilters.branchId) params.append('branchId', orderFilters.branchId);
      if (orderFilters.startDate) params.append('startDate', orderFilters.startDate);
      if (orderFilters.endDate) params.append('endDate', orderFilters.endDate);

      const url = params.toString() ? `/orders?${params.toString()}` : '/orders';
      const response = await api.get(url);
      setOrders(response.data);
    } catch (error) {
      console.error('Error loading orders:', error);
    }
  };

  const loadDailyStats = async () => {
    try {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const tomorrow = new Date(today);
      tomorrow.setDate(tomorrow.getDate() + 1);

      const response = await api.get(
        `/orders/stats?startDate=${today.toISOString()}&endDate=${tomorrow.toISOString()}`
      );
      setDailyStats({
        totalSales: response.data.totalRevenue || 0,
        totalOrders: response.data.totalOrders || 0,
        averageTicket: response.data.averageOrderValue || 0,
        completedOrders: response.data.completedOrders || 0,
      });
    } catch (error) {
      console.error('Error loading daily stats:', error);
    }
  };

  const filteredProducts = products.filter((product) => {
    const matchesSearch =
      product.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      product.description.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = !filterCategoryId || product.category?.id === filterCategoryId;
    return matchesSearch && matchesCategory && product.stock > 0;
  });

  const filteredContacts = contacts.filter((contact) => {
    const fullName = `${contact.name} ${contact.lastName || ''}`.toLowerCase();
    const search = contactSearchQuery.toLowerCase();
    return (
      fullName.includes(search) ||
      contact.phone.includes(search) ||
      contact.city?.toLowerCase().includes(search)
    );
  });

  const addToCart = (product: Product) => {
    const existingItem = cart.find((item) => item.productId === product.id);

    if (existingItem) {
      if (existingItem.quantity >= product.stock) {
        setError(`No hay suficiente stock. Disponible: ${product.stock}`);
        setTimeout(() => setError(''), 3000);
        return;
      }
      setCart(
        cart.map((item) =>
          item.productId === product.id
            ? {
                ...item,
                quantity: item.quantity + 1,
                subtotal: (item.quantity + 1) * item.unitPrice - item.discount,
              }
            : item
        )
      );
    } else {
      setCart([
        ...cart,
        {
          productId: product.id,
          product,
          quantity: 1,
          unitPrice: product.price,
          discount: 0,
          subtotal: product.price,
        },
      ]);
    }
    setError('');
    setSearchQuery(''); // Clear search after adding
    searchInputRef.current?.focus(); // Keep focus on search
  };

  const updateCartItem = (productId: string, quantity: number) => {
    setCart(
      cart.map((item) => {
        if (item.productId === productId) {
          const product = products.find((p) => p.id === productId);
          if (quantity > (product?.stock || 0)) {
            setError(`No hay suficiente stock. Disponible: ${product?.stock || 0}`);
            setTimeout(() => setError(''), 3000);
            return item;
          }
          const newQuantity = Math.max(1, quantity);
          return {
            ...item,
            quantity: newQuantity,
            subtotal: newQuantity * item.unitPrice - item.discount,
          };
        }
        return item;
      })
    );
    setError('');
  };

  const updateCartItemDiscount = (productId: string, discount: number) => {
    setCart(
      cart.map((item) => {
        if (item.productId === productId) {
          const newDiscount = Math.max(0, Math.min(discount, item.quantity * item.unitPrice));
          return {
            ...item,
            discount: newDiscount,
            subtotal: item.quantity * item.unitPrice - newDiscount,
          };
        }
        return item;
      })
    );
  };

  const removeFromCart = (productId: string) => {
    setCart(cart.filter((item) => item.productId !== productId));
  };

  const clearCart = () => {
    setCart([]);
    setDiscount(0);
    setTax(0);
    setTaxPercent(0);
    setNotes('');
    setSelectedContact('');
    setContactSearchQuery('');
  };

  const calculateTotals = () => {
    const subtotal = cart.reduce((sum, item) => sum + item.subtotal, 0);
    const discountAmount =
      discountType === 'percent' ? (subtotal * discount) / 100 : discount;
    const finalSubtotal = subtotal - discountAmount;
    const finalTax = taxPercent > 0 ? (finalSubtotal * taxPercent) / 100 : tax;
    const total = Math.max(0, finalSubtotal + finalTax);
    return { subtotal, discountAmount, finalSubtotal, finalTax, total };
  };

  const handleCreateOrder = async () => {
    if (!selectedBranch) {
      setError('Debes seleccionar una sucursal');
      setTimeout(() => setError(''), 3000);
      return;
    }

    if (cart.length === 0) {
      setError('El carrito está vacío');
      setTimeout(() => setError(''), 3000);
      return;
    }

    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const { discountAmount, finalTax } = calculateTotals();
      const response = await api.post('/orders', {
        branchId: selectedBranch,
        userId: selectedContact || undefined,
        items: cart.map((item) => ({
          productId: item.productId,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          discount: item.discount,
        })),
        discount: discountAmount,
        tax: finalTax,
        notes: notes || undefined,
      });

      setSuccess('Pedido creado exitosamente');
      loadDailyStats();
      clearCart();
      setTimeout(() => {
        setSuccess('');
        if (viewMode === 'list') {
          loadOrders();
        }
      }, 3000);
    } catch (error: any) {
      console.error('Error creating order:', error);
      const errorMessage =
        error.response?.data?.message ||
        (Array.isArray(error.response?.data?.message)
          ? error.response.data.message.join(', ')
          : 'Error al crear el pedido');
      setError(errorMessage);
      setTimeout(() => setError(''), 5000);
    } finally {
      setLoading(false);
    }
  };

  const printTicket = (order: Order) => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    const ticketContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Ticket de Venta - ${order.id.substring(0, 8)}</title>
          <style>
            @media print {
              @page { margin: 0; size: 80mm auto; }
            }
            body {
              font-family: 'Courier New', monospace;
              width: 80mm;
              padding: 10px;
              margin: 0;
              font-size: 12px;
            }
            .header {
              text-align: center;
              border-bottom: 1px dashed #000;
              padding-bottom: 10px;
              margin-bottom: 10px;
            }
            .item {
              display: flex;
              justify-content: space-between;
              margin: 5px 0;
            }
            .total {
              border-top: 2px solid #000;
              padding-top: 10px;
              margin-top: 10px;
              font-weight: bold;
            }
            .footer {
              text-align: center;
              margin-top: 20px;
              font-size: 10px;
            }
          </style>
        </head>
        <body>
          <div class="header">
            <h2>SISTEMA POS</h2>
            <p>Ticket #${order.id.substring(0, 8)}</p>
            <p>${new Date(order.createdAt).toLocaleString('es-ES')}</p>
            ${order.branch ? `<p>${order.branch.name}</p>` : ''}
          </div>
          ${order.items
            ?.map(
              (item) => `
            <div class="item">
              <span>${item.product?.name || 'Producto'} x${item.quantity}</span>
              <span>Bs.${(item.subtotal).toFixed(2)}</span>
            </div>
          `
            )
            .join('')}
          <div class="total">
            <div class="item">
              <span>Subtotal:</span>
              <span>Bs.${order.subtotal.toFixed(2)}</span>
            </div>
            ${order.discount > 0 ? `
            <div class="item">
              <span>Descuento:</span>
              <span>-Bs.${order.discount.toFixed(2)}</span>
            </div>
            ` : ''}
            ${order.tax > 0 ? `
            <div class="item">
              <span>Impuestos:</span>
              <span>Bs.${order.tax.toFixed(2)}</span>
            </div>
            ` : ''}
            <div class="item">
              <span>TOTAL:</span>
              <span>Bs.${order.total.toFixed(2)}</span>
            </div>
          </div>
          ${order.user ? `
          <div style="margin-top: 10px;">
            <p><strong>Cliente:</strong> ${order.user.name} ${order.user.lastName || ''}</p>
            <p><strong>Teléfono:</strong> ${order.user.phone}</p>
          </div>
          ` : ''}
          ${order.notes ? `
          <div style="margin-top: 10px;">
            <p><strong>Notas:</strong> ${order.notes}</p>
          </div>
          ` : ''}
          <div class="footer">
            <p>Estado: ${getStatusLabel(order.status)}</p>
            <p>Gracias por su compra</p>
          </div>
        </body>
      </html>
    `;

    printWindow.document.write(ticketContent);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
      printWindow.close();
    }, 250);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'COMPLETADO':
      case 'finished':
        return 'bg-green-500/20 text-green-500 border-green-500/30';
      case 'PAGO_RECIBIDO':
      case 'confirmed':
        return 'bg-blue-500/20 text-blue-500 border-blue-500/30';
      case 'PENDIENTE_DE_PAGO':
      case 'pending_payment':
        return 'bg-yellow-500/20 text-yellow-500 border-yellow-500/30';
      case 'CANCELADO':
      case 'cancelled':
        return 'bg-red-500/20 text-red-500 border-red-500/30';
      default:
        return 'bg-gray-500/20 text-gray-500 border-gray-500/30';
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'COMPLETADO':
      case 'finished':
        return 'Completado';
      case 'PAGO_RECIBIDO':
      case 'confirmed':
        return 'Pago Recibido';
      case 'PENDIENTE_DE_PAGO':
      case 'pending_payment':
        return 'Pendiente de Pago';
      case 'CANCELADO':
      case 'cancelled':
        return 'Cancelado';
      default:
        return status;
    }
  };

  const { subtotal, discountAmount, finalSubtotal, finalTax, total } = calculateTotals();

  return (
    <div className="min-h-screen bg-background">
      {/* Header con estadísticas */}
      <div className="bg-panel border-b border-border sticky top-0 z-10">
        <div className="p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h1 className="text-3xl font-bold flex items-center gap-3">
                <ShoppingCart size={32} className="text-primary" />
                Sistema POS Profesional
              </h1>
              <p className="text-text-secondary mt-1">Punto de Venta Integrado</p>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={() => setShowKeyboardShortcuts(!showKeyboardShortcuts)}
                className="p-2 bg-background border border-border rounded-lg hover:bg-panel transition-colors"
                title="Atajos de teclado"
              >
                <Keyboard size={20} />
              </button>
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    setViewMode('pos');
                    clearCart();
                  }}
                  className={`px-4 py-2 rounded-lg font-semibold transition-all ${
                    viewMode === 'pos'
                      ? 'bg-primary text-white shadow-lg'
                      : 'bg-background border border-border text-text-secondary hover:bg-panel'
                  }`}
                >
                  Nuevo Pedido
                </button>
                <button
                  onClick={() => {
                    setViewMode('list');
                    loadOrders();
                  }}
                  className={`px-4 py-2 rounded-lg font-semibold transition-all ${
                    viewMode === 'list'
                      ? 'bg-primary text-white shadow-lg'
                      : 'bg-background border border-border text-text-secondary hover:bg-panel'
                  }`}
                >
                  Historial
                </button>
              </div>
            </div>
          </div>

          {/* Estadísticas del día */}
          {dailyStats && viewMode === 'pos' && (
            <div className="grid grid-cols-4 gap-4 mt-4">
              <div className="bg-background border border-border rounded-lg p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs text-text-secondary mb-1">Ventas del Día</p>
                    <p className="text-2xl font-bold text-primary">
                      Bs.{dailyStats.totalSales.toFixed(2)}
                    </p>
                  </div>
                  <DollarSign size={24} className="text-primary opacity-50" />
                </div>
              </div>
              <div className="bg-background border border-border rounded-lg p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs text-text-secondary mb-1">Pedidos</p>
                    <p className="text-2xl font-bold">{dailyStats.totalOrders}</p>
                  </div>
                  <ShoppingCart size={24} className="text-text-secondary opacity-50" />
                </div>
              </div>
              <div className="bg-background border border-border rounded-lg p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs text-text-secondary mb-1">Ticket Promedio</p>
                    <p className="text-2xl font-bold">
                      Bs.{dailyStats.averageTicket.toFixed(2)}
                    </p>
                  </div>
                  <TrendingUp size={24} className="text-text-secondary opacity-50" />
                </div>
              </div>
              <div className="bg-background border border-border rounded-lg p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs text-text-secondary mb-1">Completados</p>
                    <p className="text-2xl font-bold text-green-500">
                      {dailyStats.completedOrders}
                    </p>
                  </div>
                  <Check size={24} className="text-green-500 opacity-50" />
                </div>
              </div>
            </div>
          )}

          {/* Atajos de teclado */}
          {showKeyboardShortcuts && (
            <div className="mt-4 p-4 bg-background border border-border rounded-lg">
              <h3 className="font-semibold mb-2 flex items-center gap-2">
                <Keyboard size={18} />
                Atajos de Teclado
              </h3>
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div className="flex items-center gap-2">
                  <kbd className="px-2 py-1 bg-panel border border-border rounded text-xs">
                    Ctrl/Cmd + K
                  </kbd>
                  <span className="text-text-secondary">Buscar productos</span>
                </div>
                <div className="flex items-center gap-2">
                  <kbd className="px-2 py-1 bg-panel border border-border rounded text-xs">Esc</kbd>
                  <span className="text-text-secondary">Limpiar carrito</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Mensajes de error/success */}
      {error && (
        <div className="mx-6 mt-4 p-4 bg-red-500/20 border border-red-500/50 rounded-lg text-red-500 flex items-center justify-between">
          <span>{error}</span>
          <button onClick={() => setError('')} className="hover:bg-red-500/20 rounded p-1">
            <X size={18} />
          </button>
        </div>
      )}

      {success && (
        <div className="mx-6 mt-4 p-4 bg-green-500/20 border border-green-500/50 rounded-lg text-green-500 flex items-center justify-between">
          <span>{success}</span>
          <button onClick={() => setSuccess('')} className="hover:bg-green-500/20 rounded p-1">
            <X size={18} />
          </button>
        </div>
      )}

      <div className="p-6">
        {viewMode === 'pos' ? (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Panel de Productos */}
            <div className="lg:col-span-2 space-y-4">
              <div className="bg-panel border border-border rounded-lg p-6 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-xl font-bold flex items-center gap-2">
                    <Package size={24} />
                    Catálogo de Productos
                  </h2>
                  <button
                    onClick={loadProducts}
                    className="p-2 hover:bg-background rounded-lg transition-colors"
                    title="Actualizar productos"
                  >
                    <RefreshCw size={18} />
                  </button>
                </div>

                {/* Búsqueda y Filtros */}
                <div className="space-y-3 mb-6">
                  <div className="relative">
                    <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-text-secondary" size={20} />
                    <input
                      ref={searchInputRef}
                      type="text"
                      placeholder="Buscar productos... (Ctrl+K)"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && filteredProducts.length > 0) {
                          addToCart(filteredProducts[0]);
                        }
                      }}
                      className="w-full pl-12 pr-4 py-3 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary text-base"
                    />
                    {searchQuery && (
                      <button
                        onClick={() => setSearchQuery('')}
                        className="absolute right-3 top-1/2 transform -translate-y-1/2 text-text-secondary hover:text-text-primary"
                      >
                        <X size={18} />
                      </button>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <select
                      value={filterCategoryId}
                      onChange={(e) => {
                        setFilterCategoryId(e.target.value);
                        loadProducts();
                      }}
                      className="flex-1 px-4 py-2 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                    >
                      <option value="">Todas las categorías</option>
                      {categories.map((category) => (
                        <option key={category.id} value={category.id}>
                          {category.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Lista de Productos */}
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 max-h-[600px] overflow-y-auto pr-2">
                  {filteredProducts.map((product) => (
                    <button
                      key={product.id}
                      onClick={() => addToCart(product)}
                      disabled={product.stock === 0}
                      className={`p-4 bg-background border-2 border-border rounded-lg text-left hover:border-primary hover:shadow-md transition-all group ${
                        product.stock === 0
                          ? 'opacity-50 cursor-not-allowed'
                          : 'cursor-pointer'
                      }`}
                    >
                      {product.images && product.images.length > 0 ? (
                        <div className="w-full h-32 bg-panel rounded-lg mb-3 flex items-center justify-center overflow-hidden">
                          <img
                            src={product.images[0]}
                            alt={product.name}
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              (e.target as HTMLImageElement).style.display = 'none';
                            }}
                          />
                        </div>
                      ) : (
                        <div className="w-full h-32 bg-panel rounded-lg mb-3 flex items-center justify-center">
                          <ImageIcon size={32} className="text-text-secondary opacity-30" />
                        </div>
                      )}
                      <div className="font-semibold text-sm mb-1 line-clamp-2 group-hover:text-primary transition-colors">
                        {product.name}
                      </div>
                      <div className="text-primary font-bold text-lg mb-2">
                        Bs.{product.price.toFixed(2)}
                      </div>
                      <div
                        className={`text-xs font-medium px-2 py-1 rounded ${
                          product.stock === 0
                            ? 'bg-red-500/20 text-red-500'
                            : product.stock < 10
                            ? 'bg-yellow-500/20 text-yellow-500'
                            : 'bg-green-500/20 text-green-500'
                        }`}
                      >
                        Stock: {product.stock}
                      </div>
                    </button>
                  ))}
                </div>

                {filteredProducts.length === 0 && (
                  <div className="text-center py-12 text-text-secondary">
                    <Package size={64} className="mx-auto mb-4 opacity-30" />
                    <p className="text-lg">No hay productos disponibles</p>
                    <p className="text-sm mt-2">
                      {searchQuery ? 'Intenta con otra búsqueda' : 'No hay productos en esta categoría'}
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Panel del Carrito */}
            <div className="space-y-4">
              <div className="bg-panel border border-border rounded-lg p-6 shadow-sm sticky top-[200px]">
                <div className="flex items-center justify-between mb-6">
                  <h2 className="text-xl font-bold flex items-center gap-2">
                    <ShoppingCart size={24} />
                    Carrito ({cart.length})
                  </h2>
                  {cart.length > 0 && (
                    <button
                      onClick={() => {
                        if (confirm('¿Limpiar el carrito?')) {
                          clearCart();
                        }
                      }}
                      className="px-3 py-1.5 text-sm text-red-500 hover:text-red-600 hover:bg-red-500/10 rounded-lg transition-colors flex items-center gap-2"
                    >
                      <Trash2 size={16} />
                      Limpiar
                    </button>
                  )}
                </div>

                {/* Selección de Sucursal */}
                <div className="mb-4">
                  <label className="block text-sm font-semibold mb-2 flex items-center gap-2">
                    <MapPin size={16} />
                    Sucursal *
                  </label>
                  <select
                    value={selectedBranch}
                    onChange={(e) => setSelectedBranch(e.target.value)}
                    className="w-full px-4 py-2.5 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                    required
                  >
                    <option value="">Seleccionar sucursal</option>
                    {branches.map((branch) => (
                      <option key={branch.id} value={branch.id}>
                        {branch.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Búsqueda de Cliente */}
                <div className="mb-4">
                  <label className="block text-sm font-semibold mb-2 flex items-center gap-2">
                    <User size={16} />
                    Cliente (Opcional)
                  </label>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-text-secondary" size={16} />
                    <input
                      type="text"
                      placeholder="Buscar cliente..."
                      value={contactSearchQuery}
                      onChange={(e) => setContactSearchQuery(e.target.value)}
                      className="w-full pl-10 pr-4 py-2.5 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                  </div>
                  {contactSearchQuery && (
                    <select
                      value={selectedContact}
                      onChange={(e) => {
                        setSelectedContact(e.target.value);
                        setContactSearchQuery('');
                      }}
                      className="w-full mt-2 px-4 py-2.5 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                    >
                      <option value="">Sin cliente</option>
                      {filteredContacts.slice(0, 10).map((contact) => (
                        <option key={contact.id} value={contact.id}>
                          {contact.name} {contact.lastName || ''} - {contact.phone}
                        </option>
                      ))}
                    </select>
                  )}
                  {selectedContact && (
                    <div className="mt-2 p-2 bg-primary/10 border border-primary/30 rounded-lg flex items-center justify-between">
                      <span className="text-sm">
                        {contacts.find((c) => c.id === selectedContact)?.name}{' '}
                        {contacts.find((c) => c.id === selectedContact)?.lastName}
                      </span>
                      <button
                        onClick={() => {
                          setSelectedContact('');
                          setContactSearchQuery('');
                        }}
                        className="text-red-500 hover:text-red-600"
                      >
                        <X size={16} />
                      </button>
                    </div>
                  )}
                </div>

                {/* Items del Carrito */}
                <div className="space-y-3 mb-6 max-h-[400px] overflow-y-auto pr-2">
                  {cart.length === 0 ? (
                    <div className="text-center py-12 text-text-secondary">
                      <ShoppingCart size={48} className="mx-auto mb-3 opacity-30" />
                      <p className="text-sm">El carrito está vacío</p>
                      <p className="text-xs mt-1">Agrega productos desde el catálogo</p>
                    </div>
                  ) : (
                    cart.map((item) => (
                      <div key={item.productId} className="p-4 bg-background border border-border rounded-lg">
                        <div className="flex items-start justify-between mb-3">
                          <div className="flex-1">
                            <div className="font-semibold text-sm mb-1">{item.product.name}</div>
                            <div className="text-xs text-text-secondary">
                              Bs.{item.unitPrice.toFixed(2)} c/u
                            </div>
                          </div>
                          <button
                            onClick={() => removeFromCart(item.productId)}
                            className="text-red-500 hover:text-red-600 p-1 hover:bg-red-500/10 rounded transition-colors"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                        <div className="flex items-center gap-2 mb-2">
                          <button
                            onClick={() => updateCartItem(item.productId, item.quantity - 1)}
                            className="p-1.5 bg-panel border border-border rounded hover:bg-background transition-colors"
                          >
                            <Minus size={14} />
                          </button>
                          <input
                            type="number"
                            min="1"
                            max={item.product.stock}
                            value={item.quantity}
                            onChange={(e) =>
                              updateCartItem(item.productId, parseInt(e.target.value) || 1)
                            }
                            className="w-20 px-2 py-1.5 bg-background border border-border rounded text-center text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                          />
                          <button
                            onClick={() => updateCartItem(item.productId, item.quantity + 1)}
                            className="p-1.5 bg-panel border border-border rounded hover:bg-background transition-colors"
                          >
                            <Plus size={14} />
                          </button>
                          <div className="ml-auto font-bold text-primary">
                            Bs.{item.subtotal.toFixed(2)}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            min="0"
                            max={item.quantity * item.unitPrice}
                            step="0.01"
                            value={item.discount}
                            onChange={(e) =>
                              updateCartItemDiscount(item.productId, parseFloat(e.target.value) || 0)
                            }
                            placeholder="Descuento"
                            className="flex-1 px-2 py-1.5 bg-background border border-border rounded text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                          />
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Totales */}
                <div className="space-y-3 mb-6 border-t border-border pt-4">
                  <div className="flex justify-between text-sm">
                    <span className="text-text-secondary">Subtotal:</span>
                    <span className="font-semibold">Bs.{subtotal.toFixed(2)}</span>
                  </div>

                  {/* Descuento */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-text-secondary flex items-center gap-2">
                        <Percent size={14} />
                        Descuento:
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => setDiscountType('amount')}
                          className={`px-2 py-1 text-xs rounded ${
                            discountType === 'amount'
                              ? 'bg-primary text-white'
                              : 'bg-background border border-border'
                          }`}
                        >
                          Bs
                        </button>
                        <button
                          onClick={() => setDiscountType('percent')}
                          className={`px-2 py-1 text-xs rounded ${
                            discountType === 'percent'
                              ? 'bg-primary text-white'
                              : 'bg-background border border-border'
                          }`}
                        >
                          %
                        </button>
                      </div>
                    </div>
                    <input
                      type="number"
                      min="0"
                      max={discountType === 'percent' ? 100 : subtotal}
                      step={discountType === 'percent' ? 1 : '0.01'}
                      value={discount}
                      onChange={(e) => setDiscount(parseFloat(e.target.value) || 0)}
                      className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                      placeholder={discountType === 'percent' ? '0-100' : '0.00'}
                    />
                    {discount > 0 && (
                      <div className="text-xs text-green-500">
                        Descuento: -Bs.{discountAmount.toFixed(2)}
                      </div>
                    )}
                  </div>

                  {/* Impuestos */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-text-secondary">Impuestos:</span>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="0.1"
                        value={taxPercent}
                        onChange={(e) => {
                          setTaxPercent(parseFloat(e.target.value) || 0);
                        }}
                        placeholder="%"
                        className="w-20 px-2 py-1 bg-background border border-border rounded text-sm text-right focus:outline-none focus:ring-2 focus:ring-primary"
                      />
                    </div>
                    {taxPercent > 0 && (
                      <div className="text-xs text-text-secondary">
                        Impuestos: Bs.{finalTax.toFixed(2)}
                      </div>
                    )}
                  </div>

                  <div className="flex justify-between text-lg font-bold border-t border-border pt-3 mt-3">
                    <span>TOTAL:</span>
                    <span className="text-primary text-xl">Bs.{total.toFixed(2)}</span>
                  </div>
                </div>

                {/* Notas */}
                <div className="mb-6">
                  <label className="block text-sm font-semibold mb-2">Notas</label>
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full px-4 py-2 bg-background border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary resize-none"
                    rows={3}
                    placeholder="Notas adicionales del pedido..."
                  />
                </div>

                {/* Botón de Crear Pedido */}
                <button
                  onClick={handleCreateOrder}
                  disabled={loading || !selectedBranch || cart.length === 0}
                  className="w-full px-6 py-4 bg-primary text-white rounded-lg font-bold text-lg hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg hover:shadow-xl flex items-center justify-center gap-2"
                >
                  {loading ? (
                    <>
                      <RefreshCw size={20} className="animate-spin" />
                      Procesando...
                    </>
                  ) : (
                    <>
                      <Check size={20} />
                      Crear Pedido - Bs.{total.toFixed(2)}
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* Vista de Lista de Pedidos */
          <div className="space-y-6">
            {/* Filtros */}
            <div className="bg-panel border border-border rounded-lg p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-bold flex items-center gap-2">
                  <Filter size={24} />
                  Filtros de Búsqueda
                </h2>
                <button
                  onClick={() => {
                    setOrderFilters({
                      status: '',
                      branchId: '',
                      startDate: '',
                      endDate: '',
                    });
                  }}
                  className="px-3 py-1.5 text-sm text-text-secondary hover:text-text-primary hover:bg-background rounded-lg transition-colors"
                >
                  Limpiar
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div>
                  <label className="block text-sm font-semibold mb-2">Estado</label>
                  <select
                    value={orderFilters.status}
                    onChange={(e) =>
                      setOrderFilters({ ...orderFilters, status: e.target.value })
                    }
                    className="w-full px-4 py-2 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                  >
                    <option value="">Todos los estados</option>
                    <option value="PENDIENTE_DE_PAGO">Pendiente de Pago</option>
                    <option value="PAGO_RECIBIDO">Pago Recibido</option>
                    <option value="COMPLETADO">Completado</option>
                    <option value="CANCELADO">Cancelado</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-semibold mb-2">Sucursal</label>
                  <select
                    value={orderFilters.branchId}
                    onChange={(e) =>
                      setOrderFilters({ ...orderFilters, branchId: e.target.value })
                    }
                    className="w-full px-4 py-2 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                  >
                    <option value="">Todas las sucursales</option>
                    {branches.map((branch) => (
                      <option key={branch.id} value={branch.id}>
                        {branch.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-semibold mb-2">Fecha Inicio</label>
                  <input
                    type="date"
                    value={orderFilters.startDate}
                    onChange={(e) =>
                      setOrderFilters({ ...orderFilters, startDate: e.target.value })
                    }
                    className="w-full px-4 py-2 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold mb-2">Fecha Fin</label>
                  <input
                    type="date"
                    value={orderFilters.endDate}
                    onChange={(e) =>
                      setOrderFilters({ ...orderFilters, endDate: e.target.value })
                    }
                    className="w-full px-4 py-2 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>
              </div>
            </div>

            {/* Lista de Pedidos */}
            <div className="bg-panel border border-border rounded-lg p-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl font-bold">Historial de Pedidos</h2>
                <div className="text-sm text-text-secondary">
                  {orders.length} {orders.length === 1 ? 'pedido' : 'pedidos'}
                </div>
              </div>
              <div className="space-y-4">
                {orders.length === 0 ? (
                  <div className="text-center py-16 text-text-secondary">
                    <ShoppingCart size={64} className="mx-auto mb-4 opacity-30" />
                    <p className="text-lg">No hay pedidos registrados</p>
                    <p className="text-sm mt-2">
                      {Object.values(orderFilters).some((f) => f)
                        ? 'Intenta con otros filtros'
                        : 'Los pedidos aparecerán aquí'}
                    </p>
                  </div>
                ) : (
                  orders.map((order) => (
                    <div
                      key={order.id}
                      className="p-6 bg-background border border-border rounded-lg hover:border-primary/50 hover:shadow-md transition-all"
                    >
                      <div className="flex items-start justify-between mb-4">
                        <div className="flex-1">
                          <div className="flex items-center gap-3 mb-3 flex-wrap">
                            <span className="text-sm font-mono text-text-secondary bg-panel px-3 py-1 rounded-lg">
                              #{order.id.substring(0, 8)}
                            </span>
                            {!order.agent && (
                              <span className="px-3 py-1 bg-blue-500/20 text-blue-500 text-xs font-semibold rounded-lg border border-blue-500/30">
                                🤖 Bot
                              </span>
                            )}
                            <select
                              value={order.status}
                              onChange={async (e) => {
                                try {
                                  await api.patch(`/orders/${order.id}`, {
                                    status: e.target.value,
                                  });
                                  await loadOrders();
                                  await loadDailyStats();
                                  setSuccess('Estado actualizado');
                                  setTimeout(() => setSuccess(''), 3000);
                                } catch (error: any) {
                                  const errorMessage =
                                    error.response?.data?.message || 'Error al actualizar el estado';
                                  setError(errorMessage);
                                  setTimeout(() => setError(''), 3000);
                                }
                              }}
                              disabled={
                                order.status === 'COMPLETADO' ||
                                order.status === 'CANCELADO' ||
                                order.status === 'finished' ||
                                order.status === 'cancelled'
                              }
                              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${getStatusColor(
                                order.status
                              )} ${
                                order.status === 'COMPLETADO' ||
                                order.status === 'CANCELADO' ||
                                order.status === 'finished' ||
                                order.status === 'cancelled'
                                  ? 'opacity-50 cursor-not-allowed'
                                  : 'hover:opacity-80'
                              }`}
                            >
                              <option value="PENDIENTE_DE_PAGO">Pendiente de Pago</option>
                              <option value="PAGO_RECIBIDO">Pago Recibido</option>
                              <option value="COMPLETADO">Completado</option>
                              <option value="CANCELADO">Cancelado</option>
                            </select>
                            {order.status !== 'COMPLETADO' &&
                              order.status !== 'CANCELADO' &&
                              order.status !== 'finished' &&
                              order.status !== 'cancelled' && (
                                <button
                                  onClick={async () => {
                                    if (
                                      !confirm(
                                        '¿Estás seguro de que quieres cancelar este pedido? Se revertirá el inventario.'
                                      )
                                    ) {
                                      return;
                                    }
                                    try {
                                      setLoading(true);
                                      await api.post(`/orders/${order.id}/cancel`);
                                      await loadOrders();
                                      await loadDailyStats();
                                      setSuccess('Pedido cancelado exitosamente');
                                      setTimeout(() => setSuccess(''), 3000);
                                    } catch (error: any) {
                                      const errorMessage =
                                        error.response?.data?.message ||
                                        'Error al cancelar el pedido';
                                      setError(errorMessage);
                                      setTimeout(() => setError(''), 3000);
                                    } finally {
                                      setLoading(false);
                                    }
                                  }}
                                  className="px-3 py-1.5 bg-red-500/20 text-red-500 hover:bg-red-500/30 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1 border border-red-500/30"
                                >
                                  <Ban size={14} />
                                  Cancelar
                                </button>
                              )}
                            <button
                              onClick={() => printTicket(order)}
                              className="px-3 py-1.5 bg-background border border-border hover:bg-panel rounded-lg text-xs font-semibold transition-colors flex items-center gap-1"
                              title="Imprimir ticket"
                            >
                              <Printer size={14} />
                              Imprimir
                            </button>
                          </div>
                          <div className="flex items-center gap-4 text-sm text-text-secondary flex-wrap">
                            {order.branch && (
                              <div className="flex items-center gap-1.5">
                                <MapPin size={14} />
                                {order.branch.name}
                              </div>
                            )}
                            {order.user && (
                              <div className="flex items-center gap-1.5">
                                <User size={14} />
                                {order.user.name} {order.user.lastName || ''}
                              </div>
                            )}
                            <div className="flex items-center gap-1.5">
                              <Calendar size={14} />
                              {new Date(order.createdAt).toLocaleString('es-ES')}
                            </div>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-3xl font-bold text-primary mb-1">
                            Bs.{order.total.toFixed(2)}
                          </div>
                          <div className="text-xs text-text-secondary">
                            {order.items?.length || 0} {order.items?.length === 1 ? 'item' : 'items'}
                          </div>
                        </div>
                      </div>
                      {order.notes && (
                        <div className="text-sm text-text-secondary mb-3 p-3 bg-panel rounded-lg italic border-l-4 border-primary/30">
                          <strong>Notas:</strong> {order.notes}
                        </div>
                      )}
                      {order.items && order.items.length > 0 && (
                        <div className="mt-4 pt-4 border-t border-border">
                          <div className="text-sm font-semibold mb-3">Items del Pedido:</div>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                            {order.items.map((item) => (
                              <div
                                key={item.id}
                                className="flex justify-between text-sm p-2 bg-panel rounded-lg"
                              >
                                <span className="text-text-secondary">
                                  {item.product?.name || 'Producto'} x{item.quantity}
                                </span>
                                <span className="font-semibold">
                                  Bs.{(item.quantity * item.unitPrice - item.discount).toFixed(2)}
                                </span>
                              </div>
                            ))}
                          </div>
                          <div className="mt-3 pt-3 border-t border-border flex justify-between text-sm">
                            <span className="text-text-secondary">Subtotal:</span>
                            <span className="font-semibold">Bs.{order.subtotal.toFixed(2)}</span>
                          </div>
                          {order.discount > 0 && (
                            <div className="flex justify-between text-sm text-red-500">
                              <span>Descuento:</span>
                              <span>-Bs.{order.discount.toFixed(2)}</span>
                            </div>
                          )}
                          {order.tax > 0 && (
                            <div className="flex justify-between text-sm">
                              <span className="text-text-secondary">Impuestos:</span>
                              <span className="font-semibold">Bs.{order.tax.toFixed(2)}</span>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
