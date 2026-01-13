'use client';

import { useState, useEffect, useRef } from 'react';
import {
  ShoppingCart,
  Check,
  X,
  Package,
  MapPin,
  DollarSign,
  AlertCircle,
  Loader2,
  Plus,
  Minus,
  Trash2,
  Search,
  Edit2,
  Save,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import api from '@/lib/api';
import { useNotifications } from '@/lib/notifications';

interface CartItem {
  id: string;
  productId: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
  product?: {
    id: string;
    name: string;
    price: number;
    stock: number;
    category?: {
      name: string;
    };
  };
  combo?: {
    id: string;
    name: string;
    offerPrice: number;
  };
}

interface Cart {
  id: string;
  conversationId: string;
  branchId?: string;
  status: 'ACTIVE' | 'CONFIRMED' | 'CONVERTED' | 'CANCELLED';
  confirmedAt?: string;
  convertedAt?: string;
  notes?: string;
  items: CartItem[];
  branch?: {
    id: string;
    name: string;
    address: string;
  };
}

interface Product {
  id: string;
  name: string;
  price: number;
  stock: number;
  category?: {
    name: string;
  };
}

interface Branch {
  id: string;
  name: string;
  address: string;
}

interface CartViewProps {
  conversationId: string;
  onOrderCreated?: (orderId: string) => void;
}

export function CartView({ conversationId, onOrderCreated }: CartViewProps) {
  const [cart, setCart] = useState<Cart | null>(null);
  const [loading, setLoading] = useState(true);
  const [converting, setConverting] = useState(false);
  const [showAddProduct, setShowAddProduct] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [products, setProducts] = useState<Product[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [editingQuantity, setEditingQuantity] = useState<string | null>(null);
  const [quantityValue, setQuantityValue] = useState<number>(1);
  const [editingNotes, setEditingNotes] = useState(false);
  const [notesValue, setNotesValue] = useState('');
  const [selectingBranch, setSelectingBranch] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const { showSuccess, showError } = useNotifications();

  useEffect(() => {
    if (conversationId) {
      loadCart();
      loadProducts();
      loadBranches();
    }
  }, [conversationId]);

  useEffect(() => {
    if (showAddProduct && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [showAddProduct]);

  const loadCart = async () => {
    try {
      setLoading(true);
      const response = await api.get(`/carts/conversation/${conversationId}`);
      setCart(response.data);
      if (response.data.notes) {
        setNotesValue(response.data.notes);
      }
    } catch (error: any) {
      console.error('Error loading cart:', error);
      if (error.response?.status !== 404) {
        showError('Error al cargar el carrito');
      }
    } finally {
      setLoading(false);
    }
  };

  const loadProducts = async () => {
    try {
      const response = await api.get('/products?isActive=true');
      setProducts(response.data);
    } catch (error) {
      console.error('Error loading products:', error);
    }
  };

  const loadBranches = async () => {
    try {
      const response = await api.get('/branches?activeOnly=true');
      setBranches(response.data);
    } catch (error) {
      console.error('Error loading branches:', error);
    }
  };

  const handleAddProduct = async (product: Product) => {
    if (!cart || cart.status === 'CONVERTED') {
      showError('No se puede modificar un carrito convertido');
      return;
    }

    try {
      await api.post(`/carts/conversation/${conversationId}/items`, {
        items: [{
          productId: product.id,
          quantity: 1,
        }],
      });
      showSuccess(`${product.name} agregado al carrito`);
      setSearchQuery('');
      setShowAddProduct(false);
      await loadCart();
    } catch (error: any) {
      console.error('Error adding product:', error);
      const errorMessage = error.response?.data?.message || 'Error al agregar producto';
      showError(errorMessage);
    }
  };

  const handleUpdateQuantity = async (itemId: string, quantity: number) => {
    if (!cart || cart.status === 'CONVERTED') {
      showError('No se puede modificar un carrito convertido');
      return;
    }

    if (quantity < 1) {
      showError('La cantidad debe ser al menos 1');
      return;
    }

    try {
      await api.patch(`/carts/conversation/${conversationId}/items/${itemId}`, {
        quantity,
      });
      setEditingQuantity(null);
      await loadCart();
    } catch (error: any) {
      console.error('Error updating quantity:', error);
      const errorMessage = error.response?.data?.message || 'Error al actualizar cantidad';
      showError(errorMessage);
    }
  };

  const handleRemoveItem = async (itemId: string) => {
    if (!cart || cart.status === 'CONVERTED') {
      showError('No se puede modificar un carrito convertido');
      return;
    }

    if (!confirm('¿Eliminar este producto del carrito?')) {
      return;
    }

    try {
      await api.delete(`/carts/conversation/${conversationId}/items/${itemId}`);
      showSuccess('Producto eliminado del carrito');
      await loadCart();
    } catch (error: any) {
      console.error('Error removing item:', error);
      const errorMessage = error.response?.data?.message || 'Error al eliminar producto';
      showError(errorMessage);
    }
  };

  const handleUpdateBranch = async (branchId: string) => {
    if (!cart || cart.status === 'CONVERTED') {
      showError('No se puede modificar un carrito convertido');
      return;
    }

    try {
      await api.patch(`/carts/conversation/${conversationId}`, {
        branchId,
      });
      showSuccess('Sucursal actualizada');
      setSelectingBranch(false);
      await loadCart();
    } catch (error: any) {
      console.error('Error updating branch:', error);
      const errorMessage = error.response?.data?.message || 'Error al actualizar sucursal';
      showError(errorMessage);
    }
  };

  const handleUpdateNotes = async () => {
    if (!cart || cart.status === 'CONVERTED') {
      showError('No se puede modificar un carrito convertido');
      return;
    }

    try {
      await api.patch(`/carts/conversation/${conversationId}`, {
        notes: notesValue || undefined,
      });
      showSuccess('Notas actualizadas');
      setEditingNotes(false);
      await loadCart();
    } catch (error: any) {
      console.error('Error updating notes:', error);
      const errorMessage = error.response?.data?.message || 'Error al actualizar notas';
      showError(errorMessage);
    }
  };

  const handleConfirmCart = async () => {
    if (!cart || cart.status !== 'ACTIVE') {
      showError('Solo se pueden confirmar carritos activos');
      return;
    }

    if (!cart.branchId) {
      showError('El carrito debe tener una sucursal asignada antes de confirmar');
      return;
    }

    if (cart.items.length === 0) {
      showError('El carrito está vacío');
      return;
    }

    if (!confirm('¿Confirmar este pedido?\n\nEsto marcará el carrito como confirmado y notificará al cliente.')) {
      return;
    }

    setConfirming(true);
    try {
      await api.post(`/carts/conversation/${conversationId}/confirm`, {
        branchId: cart.branchId,
        notes: cart.notes,
      });
      
      showSuccess('Carrito confirmado exitosamente');
      await loadCart();
    } catch (error: any) {
      console.error('Error confirming cart:', error);
      const errorMessage = error.response?.data?.message || 'Error al confirmar el carrito';
      showError(errorMessage);
    } finally {
      setConfirming(false);
    }
  };

  const handleConvertToOrder = async () => {
    if (!cart || cart.status !== 'CONFIRMED') {
      showError('Solo se pueden convertir carritos confirmados');
      return;
    }

    if (!cart.branchId) {
      showError('El carrito debe tener una sucursal asignada');
      return;
    }

    if (!confirm('¿Confirmar la creación del pedido en el Sistema POS?\n\nEsto creará el pedido y enviará los métodos de pago al cliente.')) {
      return;
    }

    setConverting(true);
    try {
      const response = await api.post(`/carts/conversation/${conversationId}/convert-to-order`);
      
      showSuccess(`Pedido creado exitosamente: #${response.data.id.substring(0, 8)}`);
      
      await loadCart();
      
      if (onOrderCreated) {
        onOrderCreated(response.data.id);
      }
    } catch (error: any) {
      console.error('Error converting cart to order:', error);
      const errorMessage = error.response?.data?.message || 'Error al crear el pedido';
      showError(errorMessage);
    } finally {
      setConverting(false);
    }
  };

  // Filter products by search query
  const filteredProducts = products.filter((product) =>
    product.name.toLowerCase().includes(searchQuery.toLowerCase())
  ).slice(0, 10); // Limit to 10 results

  if (loading) {
    return (
      <div className="p-4 bg-panel border border-border rounded-lg">
        <div className="flex items-center justify-center py-8">
          <Loader2 size={24} className="animate-spin text-primary" />
          <span className="ml-2 text-text-secondary">Cargando carrito...</span>
        </div>
      </div>
    );
  }

  if (!cart) {
    return (
      <div className="p-4 bg-panel border border-border rounded-lg">
        <div className="text-center py-8 text-text-secondary">
          <ShoppingCart size={48} className="mx-auto mb-3 opacity-30" />
          <p>No hay carrito disponible para esta conversación</p>
        </div>
      </div>
    );
  }

  const subtotal = cart.items.reduce((sum, item) => sum + item.subtotal, 0);
  const itemCount = cart.items.reduce((sum, item) => sum + item.quantity, 0);
  const isConfirmed = cart.status === 'CONFIRMED';
  const isConverted = cart.status === 'CONVERTED';
  const canEdit = cart.status === 'ACTIVE' || cart.status === 'CONFIRMED';
  const isActive = cart.status === 'ACTIVE';

  return (
    <div className="bg-panel border border-border rounded-lg overflow-hidden">
      {/* Header */}
      <div className="p-4 bg-background border-b border-border">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-3">
            <ShoppingCart size={24} className="text-primary" />
            <div>
              <h3 className="font-bold text-lg">Carrito de Compras</h3>
              <p className="text-xs text-text-secondary">
                {itemCount} {itemCount === 1 ? 'producto' : 'productos'}
              </p>
            </div>
          </div>
          <div className={`px-3 py-1 rounded-full text-xs font-semibold ${
            cart.status === 'ACTIVE' 
              ? 'bg-yellow-500/20 text-yellow-500'
              : cart.status === 'CONFIRMED'
              ? 'bg-blue-500/20 text-blue-500'
              : cart.status === 'CONVERTED'
              ? 'bg-green-500/20 text-green-500'
              : 'bg-gray-500/20 text-gray-500'
          }`}>
            {cart.status === 'ACTIVE' && 'Activo'}
            {cart.status === 'CONFIRMED' && '✅ Confirmado'}
            {cart.status === 'CONVERTED' && '✓ Convertido'}
            {cart.status === 'CANCELLED' && 'Cancelado'}
          </div>
        </div>
        
        {/* Action buttons for agents */}
        {canEdit && (
          <div className="flex gap-2 mt-3">
            <button
              onClick={() => setShowAddProduct(!showAddProduct)}
              className="flex-1 px-3 py-2 bg-primary text-white rounded-md hover:bg-primary/90 transition-colors flex items-center justify-center gap-2 text-sm font-semibold"
            >
              <Plus size={16} />
              Agregar Producto
            </button>
          </div>
        )}
      </div>

      {/* Add Product Modal/Section */}
      {showAddProduct && canEdit && (
        <div className="p-4 bg-background border-b border-border">
          <div className="relative mb-3">
            <Search size={18} className="absolute left-3 top-1/2 transform -translate-y-1/2 text-text-secondary" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar producto..."
              className="w-full pl-10 pr-4 py-2 bg-panel border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-primary text-sm"
            />
            <button
              onClick={() => {
                setShowAddProduct(false);
                setSearchQuery('');
              }}
              className="absolute right-3 top-1/2 transform -translate-y-1/2 text-text-secondary hover:text-text-primary"
            >
              <X size={18} />
            </button>
          </div>
          
          {searchQuery && (
            <div className="max-h-48 overflow-y-auto border border-border rounded-md bg-panel">
              {filteredProducts.length === 0 ? (
                <div className="p-4 text-center text-sm text-text-secondary">
                  No se encontraron productos
                </div>
              ) : (
                filteredProducts.map((product) => (
                  <button
                    key={product.id}
                    onClick={() => handleAddProduct(product)}
                    className="w-full p-3 text-left hover:bg-background transition-colors border-b border-border last:border-b-0 flex items-center justify-between"
                  >
                    <div className="flex-1">
                      <p className="font-semibold text-sm">{product.name}</p>
                      <p className="text-xs text-text-secondary">
                        {product.category?.name} • Stock: {product.stock}
                      </p>
                    </div>
                    <div className="text-right ml-4">
                      <p className="font-bold text-primary">Bs.{product.price.toFixed(2)}</p>
                    </div>
                  </button>
                ))
              )}
            </div>
          )}
        </div>
      )}

      {/* Alert if cart is confirmed and waiting for agent */}
      {isConfirmed && !isConverted && (
        <div className="p-4 bg-blue-500/20 border-b border-blue-500/30">
          <div className="flex items-start gap-3">
            <AlertCircle size={20} className="text-blue-500 mt-0.5" />
            <div className="flex-1">
              <p className="font-semibold text-blue-500 text-sm">
                ⚠️ Carrito confirmado por el cliente
              </p>
              <p className="text-xs text-blue-400 mt-1">
                El cliente ha confirmado este carrito. Puedes modificar productos antes de confirmar el pedido en el Sistema POS.
              </p>
              {cart.confirmedAt && (
                <p className="text-xs text-blue-400/70 mt-1">
                  Confirmado: {new Date(cart.confirmedAt).toLocaleString('es-ES')}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Cart Items */}
      <div className="p-4 space-y-3 max-h-[400px] overflow-y-auto">
        {cart.items.length === 0 ? (
          <div className="text-center py-8 text-text-secondary">
            <Package size={48} className="mx-auto mb-3 opacity-30" />
            <p className="text-sm">El carrito está vacío</p>
            {canEdit && (
              <button
                onClick={() => setShowAddProduct(true)}
                className="mt-3 px-4 py-2 bg-primary text-white rounded-md hover:bg-primary/90 transition-colors text-sm"
              >
                Agregar primer producto
              </button>
            )}
          </div>
        ) : (
          cart.items.map((item) => (
            <div
              key={item.id}
              className="p-3 bg-background border border-border rounded-lg"
            >
              <div className="flex items-start justify-between mb-2">
                <div className="flex-1">
                  <h4 className="font-semibold text-sm">
                    {item.product?.name || item.combo?.name || 'Producto'}
                  </h4>
                  {item.product?.category && (
                    <p className="text-xs text-text-secondary">
                      {item.product.category.name}
                    </p>
                  )}
                </div>
                <div className="text-right">
                  <p className="font-bold text-primary">
                    Bs.{item.subtotal.toFixed(2)}
                  </p>
                  <p className="text-xs text-text-secondary">
                    Bs.{item.unitPrice.toFixed(2)} c/u
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-between mt-2 pt-2 border-t border-border">
                <div className="flex items-center gap-2">
                  {editingQuantity === item.id ? (
                    <>
                      <input
                        type="number"
                        min="1"
                        value={quantityValue}
                        onChange={(e) => setQuantityValue(parseInt(e.target.value) || 1)}
                        onKeyPress={(e) => {
                          if (e.key === 'Enter') {
                            handleUpdateQuantity(item.id, quantityValue);
                          }
                        }}
                        className="w-16 px-2 py-1 border border-border rounded text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                        autoFocus
                      />
                      <button
                        onClick={() => handleUpdateQuantity(item.id, quantityValue)}
                        className="p-1 text-green-500 hover:bg-green-500/20 rounded"
                        title="Guardar"
                      >
                        <Check size={16} />
                      </button>
                      <button
                        onClick={() => {
                          setEditingQuantity(null);
                          setQuantityValue(item.quantity);
                        }}
                        className="p-1 text-red-500 hover:bg-red-500/20 rounded"
                        title="Cancelar"
                      >
                        <X size={16} />
                      </button>
                    </>
                  ) : (
                    <>
                      <span className="text-xs text-text-secondary">
                        Cantidad: <span className="font-semibold">{item.quantity}</span>
                      </span>
                      {canEdit && (
                        <button
                          onClick={() => {
                            setEditingQuantity(item.id);
                            setQuantityValue(item.quantity);
                          }}
                          className="p-1 text-text-secondary hover:text-primary hover:bg-primary/20 rounded transition-colors"
                          title="Editar cantidad"
                        >
                          <Edit2 size={14} />
                        </button>
                      )}
                      {canEdit && (
                        <>
                          <button
                            onClick={() => handleUpdateQuantity(item.id, item.quantity + 1)}
                            className="p-1 text-green-500 hover:bg-green-500/20 rounded transition-colors"
                            title="Aumentar"
                          >
                            <Plus size={14} />
                          </button>
                          <button
                            onClick={() => {
                              if (item.quantity > 1) {
                                handleUpdateQuantity(item.id, item.quantity - 1);
                              }
                            }}
                            disabled={item.quantity <= 1}
                            className="p-1 text-orange-500 hover:bg-orange-500/20 rounded transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                            title="Disminuir"
                          >
                            <Minus size={14} />
                          </button>
                        </>
                      )}
                    </>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {item.product && (
                    <span className={`text-xs px-2 py-1 rounded ${
                      item.product.stock === 0
                        ? 'bg-red-500/20 text-red-500'
                        : item.product.stock < 10
                        ? 'bg-yellow-500/20 text-yellow-500'
                        : 'bg-green-500/20 text-green-500'
                    }`}>
                      Stock: {item.product.stock}
                    </span>
                  )}
                  {canEdit && (
                    <button
                      onClick={() => handleRemoveItem(item.id)}
                      className="p-1 text-red-500 hover:bg-red-500/20 rounded transition-colors"
                      title="Eliminar"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Branch Info - Editable */}
      <div className="p-4 bg-background border-t border-border">
        {selectingBranch ? (
          <div className="space-y-2">
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-semibold text-text-secondary">Seleccionar Sucursal:</p>
              <button
                onClick={() => setSelectingBranch(false)}
                className="p-1 text-text-secondary hover:text-text-primary"
              >
                <X size={16} />
              </button>
            </div>
            <div className="max-h-48 overflow-y-auto border border-border rounded-md">
              {branches.map((branch) => (
                <button
                  key={branch.id}
                  onClick={() => handleUpdateBranch(branch.id)}
                  className={`w-full p-3 text-left hover:bg-panel transition-colors border-b border-border last:border-b-0 ${
                    cart.branchId === branch.id ? 'bg-primary/10' : ''
                  }`}
                >
                  <p className="font-semibold text-sm">{branch.name}</p>
                  <p className="text-xs text-text-secondary">{branch.address}</p>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex items-start gap-2">
            <MapPin size={16} className="text-text-secondary mt-0.5" />
            <div className="flex-1">
              {cart.branch ? (
                <>
                  <p className="text-sm font-semibold">{cart.branch.name}</p>
                  <p className="text-xs text-text-secondary">{cart.branch.address}</p>
                </>
              ) : (
                <p className="text-sm text-text-secondary">Sucursal no seleccionada</p>
              )}
            </div>
            {canEdit && (
              <button
                onClick={() => setSelectingBranch(true)}
                className="p-1 text-text-secondary hover:text-primary hover:bg-primary/20 rounded transition-colors"
                title="Cambiar sucursal"
              >
                <Edit2 size={16} />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Notes - Editable */}
      <div className="p-4 bg-background border-t border-border">
        {editingNotes ? (
          <div className="space-y-2">
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-semibold text-text-secondary">Notas:</p>
              <div className="flex gap-1">
                <button
                  onClick={handleUpdateNotes}
                  className="p-1 text-green-500 hover:bg-green-500/20 rounded transition-colors"
                  title="Guardar"
                >
                  <Check size={16} />
                </button>
                <button
                  onClick={() => {
                    setEditingNotes(false);
                    setNotesValue(cart.notes || '');
                  }}
                  className="p-1 text-red-500 hover:bg-red-500/20 rounded transition-colors"
                  title="Cancelar"
                >
                  <X size={16} />
                </button>
              </div>
            </div>
            <textarea
              value={notesValue}
              onChange={(e) => setNotesValue(e.target.value)}
              placeholder="Agregar notas..."
              className="w-full px-3 py-2 bg-panel border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-primary text-sm resize-none"
              rows={3}
            />
          </div>
        ) : (
          <div>
            <div className="flex items-center justify-between mb-1">
              <p className="text-xs font-semibold text-text-secondary">Notas:</p>
              {canEdit && (
                <button
                  onClick={() => {
                    setEditingNotes(true);
                    setNotesValue(cart.notes || '');
                  }}
                  className="p-1 text-text-secondary hover:text-primary hover:bg-primary/20 rounded transition-colors"
                  title="Editar notas"
                >
                  <Edit2 size={14} />
                </button>
              )}
            </div>
            <p className="text-sm text-text-primary whitespace-pre-wrap">
              {cart.notes || 'Sin notas'}
            </p>
          </div>
        )}
      </div>

      {/* Totals */}
      {cart.items.length > 0 && (
        <div className="p-4 bg-background border-t border-border space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-text-secondary">Subtotal:</span>
            <span className="font-semibold">Bs.{subtotal.toFixed(2)}</span>
          </div>
          <div className="flex justify-between text-lg font-bold border-t border-border pt-2">
            <span className="flex items-center gap-2">
              <DollarSign size={20} className="text-primary" />
              Total:
            </span>
            <span className="text-primary">Bs.{subtotal.toFixed(2)}</span>
          </div>
        </div>
      )}

      {/* Actions */}
      {isActive && cart.items.length > 0 && (
        <div className="p-4 bg-background border-t border-border">
          <button
            onClick={handleConfirmCart}
            disabled={confirming || !cart.branchId || cart.items.length === 0}
            className="w-full px-4 py-3 bg-blue-600 text-white rounded-lg font-bold hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2 shadow-lg hover:shadow-xl"
          >
            {confirming ? (
              <>
                <Loader2 size={20} className="animate-spin" />
                Confirmando...
              </>
            ) : (
              <>
                <Check size={20} />
                Confirmar Pedido - Bs.{subtotal.toFixed(2)}
              </>
            )}
          </button>
          {!cart.branchId && (
            <p className="text-xs text-red-500 mt-2 text-center">
              Selecciona una sucursal antes de confirmar el pedido
            </p>
          )}
        </div>
      )}

      {isConfirmed && !isConverted && (
        <div className="p-4 bg-background border-t border-border">
          <button
            onClick={handleConvertToOrder}
            disabled={converting || !cart.branchId || cart.items.length === 0}
            className="w-full px-4 py-3 bg-primary text-white rounded-lg font-bold hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2 shadow-lg hover:shadow-xl"
          >
            {converting ? (
              <>
                <Loader2 size={20} className="animate-spin" />
                Creando Pedido...
              </>
            ) : (
              <>
                <Check size={20} />
                Confirmar Pedido en POS - Bs.{subtotal.toFixed(2)}
              </>
            )}
          </button>
          {!cart.branchId && (
            <p className="text-xs text-red-500 mt-2 text-center">
              No se puede crear el pedido sin sucursal
            </p>
          )}
        </div>
      )}

      {isConverted && (
        <div className="p-4 bg-green-500/10 border-t border-green-500/30">
          <div className="flex items-center gap-2 justify-center">
            <Check size={16} className="text-green-500" />
            <p className="text-sm text-green-600 font-semibold">
              Pedido creado exitosamente
            </p>
          </div>
          {cart.convertedAt && (
            <p className="text-xs text-green-500/70 text-center mt-1">
              Convertido: {new Date(cart.convertedAt).toLocaleString('es-ES')}
            </p>
          )}
        </div>
      )}

    </div>
  );
}
