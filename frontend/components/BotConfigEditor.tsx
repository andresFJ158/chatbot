'use client';

import { useState, useEffect } from 'react';
import { 
  Save, Plus, X, Info, Bot, Settings, MessageSquare, MapPin, 
  ShoppingCart, Zap, HelpCircle, ChevronDown, ChevronUp,
  AlertCircle, CheckCircle2, Loader2
} from 'lucide-react';
import api from '@/lib/api';

interface BotConfig {
  id: string;
  systemPrompt: string;
  temperature: number;
  maxTokens: number;
  model: string;
  contextMessages: number;
  classificationCategories: string[];
  orderInstructions?: string;
  locationInstructions?: string;
  locationKeywords?: string;
  autoCreateOrderOnPaymentRequest?: boolean;
  autoSendQRImages?: boolean;
  notifyOrderStatusChanges?: boolean;
  findNearestBranchOnLocationShare?: boolean;
  showLocationInstructions?: boolean;
  prepareOrderInsteadOfCreate?: boolean;
  extractOrderFromContext?: boolean;
  // Configurable messages
  orderSuccessMessage?: string;
  orderErrorMessage?: string;
  orderNotFoundMessage?: string;
  orderPrepareErrorMessage?: string;
  paymentMethodsMessage?: string;
  paymentMethodsNotFoundMessage?: string;
  locationDefaultMessage?: string;
  nearestBranchMessage?: string;
  generalErrorMessage?: string;
  branchNotFoundMessage?: string;
  productsRequiredMessage?: string;
  paymentConfirmationMessage?: string;
  // Cart and order confirmation messages
  orderConfirmationRequestMessage?: string;
  orderConfirmationSuccessMessage?: string;
  orderConfirmationErrorMessage?: string;
  cartEmptyMessage?: string;
  cartSummaryMessage?: string;
  cartBranchRequiredMessage?: string;
  cartConfirmInstructionMessage?: string;
  cartErrorMessage?: string;
  // Order preparation messages
  orderSummaryWithoutBranchMessage?: string;
  orderSummaryWithBranchMessage?: string;
  orderSummaryBranchQuestionMessage?: string;
  productsNotFoundMessage?: string;
  orderPreparationErrorMessage?: string;
  // Payment methods format messages
  paymentMethodsQRTitle?: string;
  paymentMethodsBankTitle?: string;
  paymentMethodsAvailableTitle?: string;
  // Company configuration
  companyName?: string;
  welcomeMessage?: string;
}

interface FAQ {
  id: string;
  question: string;
  answer: string;
  keywords: string[];
  isActive: boolean;
  order: number;
  category?: string;
}

interface InfoTooltipProps {
  content: string;
}

function InfoTooltip({ content }: InfoTooltipProps) {
  const [show, setShow] = useState(false);
  
  return (
    <div className="relative inline-block">
      <button
        type="button"
        onMouseEnter={() => setShow(true)}
        onMouseLeave={() => setShow(false)}
        className="text-text-secondary hover:text-primary transition-colors"
        aria-label="Información"
      >
        <Info size={16} />
      </button>
      {show && (
        <div className="absolute z-50 left-0 top-6 w-64 p-3 bg-panel border border-border rounded-lg shadow-lg text-xs text-text-primary">
          {content}
          <div className="absolute -top-1 left-4 w-2 h-2 bg-panel border-l border-t border-border transform rotate-45"></div>
        </div>
      )}
    </div>
  );
}

export function BotConfigEditor() {
  const [config, setConfig] = useState<BotConfig | null>(null);
  const [faqs, setFaqs] = useState<FAQ[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<'config' | 'faq'>('config');
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
    basic: true,
    advanced: false,
    rules: true,
    messages: false,
    faq: false,
  });
  const [editingFaq, setEditingFaq] = useState<FAQ | null>(null);
  const [newFaq, setNewFaq] = useState<Partial<FAQ>>({
    question: '',
    answer: '',
    keywords: [],
    isActive: true,
    order: 0,
    category: '',
  });
  const [saveSuccess, setSaveSuccess] = useState(false);

  useEffect(() => {
    loadConfig();
    loadFaqs();
  }, []);

  const loadConfig = async () => {
    setLoading(true);
    try {
      const response = await api.get('/bot-config');
      setConfig(response.data);
    } catch (error) {
      console.error('Error loading config:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadFaqs = async () => {
    try {
      const response = await api.get('/faqs');
      setFaqs(response.data.sort((a: FAQ, b: FAQ) => a.order - b.order));
    } catch (error) {
      console.error('Error loading FAQs:', error);
    }
  };

  const handleSave = async () => {
    if (!config || saving) return;
    setSaving(true);
    setSaveSuccess(false);

    try {
      await api.put('/bot-config', {
        systemPrompt: config.systemPrompt,
        temperature: config.temperature,
        maxTokens: config.maxTokens,
        model: config.model,
        contextMessages: config.contextMessages,
        classificationCategories: config.classificationCategories,
        orderInstructions: config.orderInstructions,
        locationInstructions: config.locationInstructions,
        locationKeywords: config.locationKeywords,
        autoCreateOrderOnPaymentRequest: config.autoCreateOrderOnPaymentRequest,
        autoSendQRImages: config.autoSendQRImages,
        notifyOrderStatusChanges: config.notifyOrderStatusChanges,
        findNearestBranchOnLocationShare: config.findNearestBranchOnLocationShare,
        showLocationInstructions: config.showLocationInstructions,
        prepareOrderInsteadOfCreate: config.prepareOrderInsteadOfCreate,
        extractOrderFromContext: config.extractOrderFromContext,
        // Configurable messages
        orderSuccessMessage: config.orderSuccessMessage,
        orderErrorMessage: config.orderErrorMessage,
        orderNotFoundMessage: config.orderNotFoundMessage,
        orderPrepareErrorMessage: config.orderPrepareErrorMessage,
        paymentMethodsMessage: config.paymentMethodsMessage,
        paymentMethodsNotFoundMessage: config.paymentMethodsNotFoundMessage,
        locationDefaultMessage: config.locationDefaultMessage,
        nearestBranchMessage: config.nearestBranchMessage,
        generalErrorMessage: config.generalErrorMessage,
        branchNotFoundMessage: config.branchNotFoundMessage,
        productsRequiredMessage: config.productsRequiredMessage,
        paymentConfirmationMessage: config.paymentConfirmationMessage,
        // Cart and order confirmation messages
        orderConfirmationRequestMessage: config.orderConfirmationRequestMessage,
        orderConfirmationSuccessMessage: config.orderConfirmationSuccessMessage,
        orderConfirmationErrorMessage: config.orderConfirmationErrorMessage,
        cartEmptyMessage: config.cartEmptyMessage,
        cartSummaryMessage: config.cartSummaryMessage,
        cartBranchRequiredMessage: config.cartBranchRequiredMessage,
        cartConfirmInstructionMessage: config.cartConfirmInstructionMessage,
        cartErrorMessage: config.cartErrorMessage,
        // Order preparation messages
        orderSummaryWithoutBranchMessage: config.orderSummaryWithoutBranchMessage,
        orderSummaryWithBranchMessage: config.orderSummaryWithBranchMessage,
        orderSummaryBranchQuestionMessage: config.orderSummaryBranchQuestionMessage,
        productsNotFoundMessage: config.productsNotFoundMessage,
        orderPreparationErrorMessage: config.orderPreparationErrorMessage,
        // Payment methods format messages
        paymentMethodsQRTitle: config.paymentMethodsQRTitle,
        paymentMethodsBankTitle: config.paymentMethodsBankTitle,
        paymentMethodsAvailableTitle: config.paymentMethodsAvailableTitle,
        // Company configuration
        companyName: config.companyName,
        welcomeMessage: config.welcomeMessage,
      });
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (error) {
      console.error('Error saving config:', error);
      alert('Error al guardar la configuración');
    } finally {
      setSaving(false);
    }
  };

  const handleAddCategory = () => {
    if (!config) return;
    setConfig({
      ...config,
      classificationCategories: [...config.classificationCategories, ''],
    });
  };

  const handleRemoveCategory = (index: number) => {
    if (!config || config.classificationCategories.length <= 1) return;
    setConfig({
      ...config,
      classificationCategories: config.classificationCategories.filter((_, i) => i !== index),
    });
  };

  const handleCategoryChange = (index: number, value: string) => {
    if (!config) return;
    const newCategories = [...config.classificationCategories];
    newCategories[index] = value;
    setConfig({
      ...config,
      classificationCategories: newCategories,
    });
  };

  const toggleSection = (section: string) => {
    setExpandedSections(prev => ({
      ...prev,
      [section]: !prev[section],
    }));
  };

  const handleCreateFaq = async () => {
    try {
      await api.post('/faqs', newFaq);
      await loadFaqs();
      setNewFaq({
        question: '',
        answer: '',
        keywords: [],
        isActive: true,
        order: 0,
        category: '',
      });
    } catch (error) {
      console.error('Error creating FAQ:', error);
      alert('Error al crear la FAQ');
    }
  };

  const handleUpdateFaq = async (id: string, data: Partial<FAQ>) => {
    try {
      await api.put(`/faqs/${id}`, data);
      await loadFaqs();
      setEditingFaq(null);
    } catch (error) {
      console.error('Error updating FAQ:', error);
      alert('Error al actualizar la FAQ');
    }
  };

  const handleDeleteFaq = async (id: string) => {
    if (!confirm('¿Estás seguro de eliminar esta FAQ?')) return;
    try {
      await api.delete(`/faqs/${id}`);
      await loadFaqs();
    } catch (error) {
      console.error('Error deleting FAQ:', error);
      alert('Error al eliminar la FAQ');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-12">
        <Loader2 className="animate-spin text-primary" size={32} />
      </div>
    );
  }

  if (!config) {
    return (
      <div className="p-4 text-center text-text-secondary">
        <AlertCircle className="mx-auto mb-2" size={24} />
        No se pudo cargar la configuración
      </div>
    );
  }

  return (
    <div className="w-full max-w-7xl mx-auto">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-text-primary mb-2 flex items-center gap-3">
          <Bot size={32} className="text-primary" />
          Configuración del Bot
        </h1>
        <p className="text-text-secondary">Personaliza el comportamiento y las respuestas de tu asistente virtual</p>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 mb-6 border-b border-border overflow-x-auto">
        <button
          onClick={() => setActiveTab('config')}
          className={`px-6 py-3 font-medium transition-colors whitespace-nowrap ${
            activeTab === 'config'
              ? 'text-primary border-b-2 border-primary'
              : 'text-text-secondary hover:text-text-primary'
          }`}
        >
          <Settings size={18} className="inline mr-2" />
          Configuración
        </button>
        <button
          onClick={() => setActiveTab('faq')}
          className={`px-6 py-3 font-medium transition-colors whitespace-nowrap ${
            activeTab === 'faq'
              ? 'text-primary border-b-2 border-primary'
              : 'text-text-secondary hover:text-text-primary'
          }`}
        >
          <HelpCircle size={18} className="inline mr-2" />
          Preguntas Frecuentes (FAQ)
        </button>
      </div>

      {/* Config Tab */}
      {activeTab === 'config' && (
        <div className="space-y-6">
          {/* Basic Settings Section */}
          <div className="bg-panel border border-border rounded-lg overflow-hidden">
            <button
              onClick={() => toggleSection('basic')}
              className="w-full px-6 py-4 flex items-center justify-between bg-background hover:bg-background/80 transition-colors"
            >
              <div className="flex items-center gap-3">
                <Settings size={20} className="text-primary" />
                <h2 className="text-lg font-semibold text-text-primary">Configuración Básica</h2>
              </div>
              {expandedSections.basic ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
            </button>
            
            {expandedSections.basic && (
              <div className="p-6 space-y-6">
                <div>
                  <label className="block text-sm font-medium mb-2 flex items-center gap-2">
                    Nombre de la Empresa
                    <InfoTooltip content="Nombre de tu empresa que aparecerá en los mensajes del bot. Este nombre se usará en el saludo y en todas las referencias a la empresa. Si no se configura, se usará 'Nuestra empresa' o la variable de entorno COMPANY_NAME." />
                  </label>
                  <input
                    type="text"
                    value={config.companyName || ''}
                    onChange={(e) => setConfig({ ...config, companyName: e.target.value })}
                    className="w-full px-4 py-2 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                    placeholder="Ej: Mi Empresa S.A."
                  />
                  <p className="text-xs text-text-secondary mt-2">
                    Este nombre se usará en el mensaje de bienvenida y evitará que el bot invente nombres de empresa.
                  </p>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2 flex items-center gap-2">
                    Mensaje de Bienvenida Personalizado
                    <InfoTooltip content="Mensaje fijo que se mostrará cuando el usuario diga 'hola' por primera vez. Si no se configura, se usará un mensaje predeterminado. Este mensaje NO es generado por IA, es fijo para evitar que el bot invente información." />
                  </label>
                  <textarea
                    value={config.welcomeMessage || ''}
                    onChange={(e) => setConfig({ ...config, welcomeMessage: e.target.value })}
                    rows={6}
                    className="w-full px-4 py-3 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary text-sm resize-y"
                    placeholder="Deja vacío para usar el mensaje predeterminado. Puedes usar ${companyName} para insertar el nombre de la empresa."
                  />
                  <p className="text-xs text-text-secondary mt-2">
                    Si está vacío, se usará un mensaje predeterminado con el nombre de la empresa configurado arriba.
                  </p>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2 flex items-center gap-2">
                    Prompt del Sistema
                    <InfoTooltip content="Define la personalidad y comportamiento principal del bot. Este prompt se envía al modelo de IA en cada conversación." />
                  </label>
                  <textarea
                    value={config.systemPrompt}
                    onChange={(e) => setConfig({ ...config, systemPrompt: e.target.value })}
                    rows={8}
                    className="w-full px-4 py-3 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary font-mono text-sm resize-y"
                    placeholder="Escribe el prompt del sistema para el bot..."
                  />
                  <p className="text-xs text-text-secondary mt-2">
                    Este prompt define el comportamiento y personalidad del bot. Sé específico sobre su rol y limitaciones.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-sm font-medium mb-2 flex items-center gap-2">
                      Temperatura: {config.temperature}
                      <InfoTooltip content="Controla la creatividad de las respuestas. Valores bajos (0-0.5) = más determinista y consistente. Valores altos (1-2) = más creativo y variado." />
                    </label>
                    <input
                      type="range"
                      min="0"
                      max="2"
                      step="0.1"
                      value={config.temperature}
                      onChange={(e) =>
                        setConfig({ ...config, temperature: parseFloat(e.target.value) })
                      }
                      className="w-full"
                    />
                    <div className="flex justify-between text-xs text-text-secondary mt-1">
                      <span>Determinista</span>
                      <span>Creativo</span>
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2 flex items-center gap-2">
                      Máximo de Tokens
                      <InfoTooltip content="Longitud máxima de la respuesta del bot en tokens. 1 token ≈ 0.75 palabras. Valores más altos permiten respuestas más largas pero consumen más recursos." />
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="4000"
                      value={config.maxTokens}
                      onChange={(e) =>
                        setConfig({ ...config, maxTokens: parseInt(e.target.value) })
                      }
                      className="w-full px-4 py-2 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2 flex items-center gap-2">
                      Modelo de DeepSeek
                      <InfoTooltip content="Modelo de IA a utilizar. deepseek-chat es el recomendado para conversaciones. deepseek-coder es mejor para código. deepseek-reasoner para razonamiento complejo." />
                    </label>
                    <select
                      value={config.model}
                      onChange={(e) => setConfig({ ...config, model: e.target.value })}
                      className="w-full px-4 py-2 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                    >
                      <option value="deepseek-chat">deepseek-chat (Recomendado)</option>
                      <option value="deepseek-coder">deepseek-coder</option>
                      <option value="deepseek-reasoner">deepseek-reasoner</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2 flex items-center gap-2">
                      Mensajes de Contexto
                      <InfoTooltip content="Número de mensajes anteriores que el bot considerará al generar una respuesta. Más contexto = mejor comprensión pero más costo." />
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="20"
                      value={config.contextMessages}
                      onChange={(e) =>
                        setConfig({ ...config, contextMessages: parseInt(e.target.value) })
                      }
                      className="w-full px-4 py-2 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2 flex items-center gap-2">
                    Categorías de Clasificación
                    <InfoTooltip content="Categorías que el bot usará para clasificar automáticamente los mensajes de los usuarios. Útiles para organizar conversaciones." />
                  </label>
                  <div className="space-y-2">
                    {config.classificationCategories.map((category, index) => (
                      <div key={index} className="flex gap-2">
                        <input
                          type="text"
                          value={category}
                          onChange={(e) => handleCategoryChange(index, e.target.value)}
                          className="flex-1 px-4 py-2 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                          placeholder="Nombre de categoría"
                        />
                        {config.classificationCategories.length > 1 && (
                          <button
                            onClick={() => handleRemoveCategory(index)}
                            className="px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors"
                            aria-label="Eliminar categoría"
                          >
                            <X size={18} />
                          </button>
                        )}
                      </div>
                    ))}
                    <button
                      onClick={handleAddCategory}
                      className="px-4 py-2 bg-secondary text-text rounded-lg hover:bg-secondary/80 flex items-center gap-2 transition-colors"
                    >
                      <Plus size={18} />
                      <span>Agregar Categoría</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Advanced Instructions Section */}
          <div className="bg-panel border border-border rounded-lg overflow-hidden">
            <button
              onClick={() => toggleSection('advanced')}
              className="w-full px-6 py-4 flex items-center justify-between bg-background hover:bg-background/80 transition-colors"
            >
              <div className="flex items-center gap-3">
                <MessageSquare size={20} className="text-primary" />
                <h2 className="text-lg font-semibold text-text-primary">Instrucciones Avanzadas</h2>
              </div>
              {expandedSections.advanced ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
            </button>
            
            {expandedSections.advanced && (
              <div className="p-6 space-y-6">
                <div>
                  <label className="block text-sm font-medium mb-2 flex items-center gap-2">
                    Instrucciones para Creación de Pedidos
                    <InfoTooltip content="Instrucciones específicas que el bot seguirá cuando el usuario quiera hacer un pedido. Define el flujo paso a paso." />
                  </label>
                  <textarea
                    value={config.orderInstructions || ''}
                    onChange={(e) => setConfig({ ...config, orderInstructions: e.target.value })}
                    rows={6}
                    className="w-full px-4 py-3 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary font-mono text-sm resize-y"
                    placeholder="Instrucciones que el bot seguirá al crear pedidos..."
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2 flex items-center gap-2">
                    Instrucciones para Ubicación/Sucursales
                    <InfoTooltip content="Instrucciones que el bot dará cuando el usuario pregunte por ubicación pero no haya compartido su ubicación en Google Maps." />
                  </label>
                  <textarea
                    value={config.locationInstructions || ''}
                    onChange={(e) => setConfig({ ...config, locationInstructions: e.target.value })}
                    rows={4}
                    className="w-full px-4 py-3 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary font-mono text-sm resize-y"
                    placeholder="Instrucciones para cuando el usuario pregunta por ubicación..."
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2 flex items-center gap-2">
                    Palabras Clave para Detectar Consultas de Ubicación
                    <InfoTooltip content="Patrón regex (separado por |) para detectar cuando el usuario pregunta por ubicación. Ejemplo: ubicación|sucursal|tienda|dónde" />
                  </label>
                  <input
                    type="text"
                    value={config.locationKeywords || ''}
                    onChange={(e) => setConfig({ ...config, locationKeywords: e.target.value })}
                    className="w-full px-4 py-2 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                    placeholder="ubicación|sucursal|tienda|local|dónde|más cercan..."
                  />
                </div>
              </div>
            )}
          </div>

          {/* Rules Section */}
          <div className="bg-panel border border-border rounded-lg overflow-hidden">
            <button
              onClick={() => toggleSection('rules')}
              className="w-full px-6 py-4 flex items-center justify-between bg-background hover:bg-background/80 transition-colors"
            >
              <div className="flex items-center gap-3">
                <Zap size={20} className="text-primary" />
                <h2 className="text-lg font-semibold text-text-primary">Reglas Automáticas</h2>
              </div>
              {expandedSections.rules ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
            </button>
            
            {expandedSections.rules && (
              <div className="p-6 space-y-4">
                {[
                  {
                    key: 'autoCreateOrderOnPaymentRequest',
                    label: 'Crear Pedido al Preguntar por Métodos de Pago',
                    description: 'Crea automáticamente el pedido cuando el usuario pregunta por métodos de pago',
                    icon: ShoppingCart,
                  },
                  {
                    key: 'autoSendQRImages',
                    label: 'Enviar Imágenes QR Automáticamente',
                    description: 'Envía automáticamente las imágenes QR cuando se crea un pedido',
                    icon: MessageSquare,
                  },
                  {
                    key: 'notifyOrderStatusChanges',
                    label: 'Notificar Cambios de Estado de Pedidos',
                    description: 'Envía notificaciones por WhatsApp cuando cambia el estado de un pedido',
                    icon: Zap,
                  },
                  {
                    key: 'findNearestBranchOnLocationShare',
                    label: 'Buscar Sucursal Más Cercana al Compartir Ubicación',
                    description: 'Busca automáticamente la sucursal más cercana cuando el usuario comparte su ubicación',
                    icon: MapPin,
                  },
                  {
                    key: 'showLocationInstructions',
                    label: 'Mostrar Instrucciones de Ubicación',
                    description: 'Muestra instrucciones cuando el usuario pregunta por ubicación sin compartirla',
                    icon: MapPin,
                  },
                  {
                    key: 'prepareOrderInsteadOfCreate',
                    label: 'Preparar Pedido en Lugar de Crearlo Inmediatamente',
                    description: 'Prepara el pedido y espera a que el usuario pregunte por métodos de pago antes de crearlo',
                    icon: ShoppingCart,
                  },
                  {
                    key: 'extractOrderFromContext',
                    label: 'Extraer Información de Pedido del Contexto',
                    description: 'Extrae información del pedido del contexto de la conversación cuando se pregunta por métodos de pago',
                    icon: MessageSquare,
                  },
                ].map((rule) => {
                  const Icon = rule.icon;
                  const value = config[rule.key as keyof BotConfig] as boolean;
                  return (
                    <div
                      key={rule.key}
                      className="flex items-center justify-between p-4 bg-background border border-border rounded-lg hover:border-primary/50 transition-colors"
                    >
                      <div className="flex-1 flex items-start gap-3">
                        <Icon size={20} className="text-primary mt-0.5 flex-shrink-0" />
                        <div className="flex-1">
                          <label className="block text-sm font-medium mb-1 text-text-primary">
                            {rule.label}
                          </label>
                          <p className="text-xs text-text-secondary">{rule.description}</p>
                        </div>
                      </div>
                      <label className="relative inline-flex items-center cursor-pointer ml-4 flex-shrink-0">
                        <input
                          type="checkbox"
                          checked={value ?? true}
                          onChange={(e) =>
                            setConfig({ ...config, [rule.key]: e.target.checked } as any)
                          }
                          className="sr-only peer"
                        />
                        <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary/20 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
                      </label>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Messages Section */}
          <div className="bg-panel border border-border rounded-lg overflow-hidden">
            <button
              onClick={() => toggleSection('messages')}
              className="w-full px-6 py-4 flex items-center justify-between bg-background hover:bg-background/80 transition-colors"
            >
              <div className="flex items-center gap-3">
                <MessageSquare size={20} className="text-primary" />
                <h2 className="text-lg font-semibold text-text-primary">Mensajes del Bot</h2>
              </div>
              {expandedSections.messages ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
            </button>
            
            {expandedSections.messages && (
              <div className="p-6 space-y-6">
                <p className="text-sm text-text-secondary mb-4">
                  Personaliza todos los mensajes que el bot envía a los usuarios. Puedes usar variables como {'${orderId}'}, {'${branchName}'}, {'${total}'}, {'${itemsSummary}'}, {'${productName}'}, {'${quantity}'}, {'${unitPrice}'}, {'${error}'}, {'${itemsList}'}, {'${subtotal}'}, {'${branchAddress}'} que se reemplazarán automáticamente.
                </p>

                {/* Order Messages */}
                <div className="space-y-4">
                  <h3 className="text-md font-semibold text-text-primary border-b border-border pb-2">Mensajes de Pedidos</h3>
                  
                  <div>
                    <label className="block text-sm font-medium mb-2">
                      Mensaje de Pedido Creado Exitosamente
                      <InfoTooltip content="Mensaje cuando se crea un pedido. Variables: {'${orderId}'}, {'${branchName}'}, {'${itemsSummary}'}, {'${total}'}" />
                    </label>
                    <textarea
                      value={config.orderSuccessMessage || ''}
                      onChange={(e) => setConfig({ ...config, orderSuccessMessage: e.target.value })}
                      rows={4}
                      className="w-full px-4 py-3 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary text-sm resize-y"
                      placeholder="✅ ¡Pedido creado exitosamente!..."
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2">
                      Mensaje de Error al Crear Pedido
                      <InfoTooltip content="Mensaje cuando hay error al crear pedido. Variables: {'${error}'}" />
                    </label>
                    <textarea
                      value={config.orderErrorMessage || ''}
                      onChange={(e) => setConfig({ ...config, orderErrorMessage: e.target.value })}
                      rows={3}
                      className="w-full px-4 py-3 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary text-sm resize-y"
                      placeholder="❌ Error al crear el pedido..."
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2">
                      Mensaje cuando No se Encuentra Pedido
                      <InfoTooltip content="Mensaje cuando no se encuentra información del pedido en el contexto" />
                    </label>
                    <textarea
                      value={config.orderNotFoundMessage || ''}
                      onChange={(e) => setConfig({ ...config, orderNotFoundMessage: e.target.value })}
                      rows={2}
                      className="w-full px-4 py-3 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary text-sm resize-y"
                      placeholder="No encuentro información de tu pedido..."
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2">
                      Mensaje de Error al Preparar Pedido
                      <InfoTooltip content="Mensaje cuando hay error al preparar/cotizar pedido. Variables: {'${error}'}" />
                    </label>
                    <textarea
                      value={config.orderPrepareErrorMessage || ''}
                      onChange={(e) => setConfig({ ...config, orderPrepareErrorMessage: e.target.value })}
                      rows={2}
                      className="w-full px-4 py-3 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary text-sm resize-y"
                      placeholder="❌ Lo siento, hubo un error al preparar tu pedido..."
                    />
                  </div>
                </div>

                {/* Order Confirmation Messages */}
                <div className="space-y-4">
                  <h3 className="text-md font-semibold text-text-primary border-b border-border pb-2">Mensajes de Confirmación de Pedido</h3>
                  
                  <div>
                    <label className="block text-sm font-medium mb-2">
                      Mensaje cuando Usuario Confirma Pedido
                      <InfoTooltip content="Mensaje cuando el usuario confirma su pedido. Variables: {'${itemsSummary}'}, {'${branchName}'}" />
                    </label>
                    <textarea
                      value={config.orderConfirmationRequestMessage || ''}
                      onChange={(e) => setConfig({ ...config, orderConfirmationRequestMessage: e.target.value })}
                      rows={3}
                      className="w-full px-4 py-3 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary text-sm resize-y"
                      placeholder="✅ ¡Perfecto! He recibido tu solicitud de pedido..."
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2">
                      Mensaje de Error al Confirmar Pedido
                      <InfoTooltip content="Mensaje cuando hay error al confirmar pedido. Variables: {'${error}'}" />
                    </label>
                    <textarea
                      value={config.orderConfirmationErrorMessage || ''}
                      onChange={(e) => setConfig({ ...config, orderConfirmationErrorMessage: e.target.value })}
                      rows={2}
                      className="w-full px-4 py-3 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary text-sm resize-y"
                      placeholder="❌ Error al procesar tu solicitud..."
                    />
                  </div>
                </div>

                {/* Cart Messages */}
                <div className="space-y-4">
                  <h3 className="text-md font-semibold text-text-primary border-b border-border pb-2">Mensajes de Carrito</h3>
                  
                  <div>
                    <label className="block text-sm font-medium mb-2">
                      Mensaje de Carrito Vacío
                      <InfoTooltip content="Mensaje cuando el carrito está vacío" />
                    </label>
                    <textarea
                      value={config.cartEmptyMessage || ''}
                      onChange={(e) => setConfig({ ...config, cartEmptyMessage: e.target.value })}
                      rows={2}
                      className="w-full px-4 py-3 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary text-sm resize-y"
                      placeholder="🛒 Tu carrito está vacío..."
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2">
                      Plantilla de Resumen de Carrito
                      <InfoTooltip content="Plantilla del resumen del carrito. Variables: {'${itemsList}'}, {'${subtotal}'}, {'${total}'}" />
                    </label>
                    <textarea
                      value={config.cartSummaryMessage || ''}
                      onChange={(e) => setConfig({ ...config, cartSummaryMessage: e.target.value })}
                      rows={4}
                      className="w-full px-4 py-3 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary text-sm resize-y"
                      placeholder="🛒 **Tu Carrito de Compras:**..."
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2">
                      Mensaje cuando Falta Sucursal en Carrito
                      <InfoTooltip content="Mensaje cuando el carrito necesita una sucursal" />
                    </label>
                    <textarea
                      value={config.cartBranchRequiredMessage || ''}
                      onChange={(e) => setConfig({ ...config, cartBranchRequiredMessage: e.target.value })}
                      rows={2}
                      className="w-full px-4 py-3 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary text-sm resize-y"
                      placeholder="⚠️ Necesitas seleccionar una sucursal..."
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2">
                      Instrucción para Confirmar Carrito
                      <InfoTooltip content="Mensaje con instrucciones para confirmar el carrito. Variables: {'${branchName}'}" />
                    </label>
                    <textarea
                      value={config.cartConfirmInstructionMessage || ''}
                      onChange={(e) => setConfig({ ...config, cartConfirmInstructionMessage: e.target.value })}
                      rows={2}
                      className="w-full px-4 py-3 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary text-sm resize-y"
                      placeholder="✅ Para confirmar tu pedido, escribe..."
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2">
                      Mensaje de Error del Carrito
                      <InfoTooltip content="Mensaje cuando hay error al mostrar el carrito. Variables: {'${error}'}" />
                    </label>
                    <textarea
                      value={config.cartErrorMessage || ''}
                      onChange={(e) => setConfig({ ...config, cartErrorMessage: e.target.value })}
                      rows={2}
                      className="w-full px-4 py-3 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary text-sm resize-y"
                      placeholder="❌ Error al mostrar el carrito..."
                    />
                  </div>
                </div>

                {/* Order Preparation Messages */}
                <div className="space-y-4">
                  <h3 className="text-md font-semibold text-text-primary border-b border-border pb-2">Mensajes de Preparación de Pedido</h3>
                  
                  <div>
                    <label className="block text-sm font-medium mb-2">
                      Resumen de Pedido sin Sucursal
                      <InfoTooltip content="Resumen cuando faltan productos o sucursal. Variables: {'${productName}'}, {'${quantity}'}, {'${unitPrice}'}, {'${total}'}, {'${branchList}'}" />
                    </label>
                    <textarea
                      value={config.orderSummaryWithoutBranchMessage || ''}
                      onChange={(e) => setConfig({ ...config, orderSummaryWithoutBranchMessage: e.target.value })}
                      rows={6}
                      className="w-full px-4 py-3 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary text-sm resize-y"
                      placeholder="**📋 RESUMEN DEL PEDIDO:**..."
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2">
                      Resumen de Pedido Completo (con Sucursal)
                      <InfoTooltip content="Resumen completo cuando se tiene todo. Variables: {'${productName}'}, {'${quantity}'}, {'${unitPrice}'}, {'${total}'}, {'${branchName}'}, {'${branchAddress}'}" />
                    </label>
                    <textarea
                      value={config.orderSummaryWithBranchMessage || ''}
                      onChange={(e) => setConfig({ ...config, orderSummaryWithBranchMessage: e.target.value })}
                      rows={6}
                      className="w-full px-4 py-3 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary text-sm resize-y"
                      placeholder="¡Perfecto! Aquí tienes la cotización..."
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2">
                      Pregunta por Sucursal
                      <InfoTooltip content="Mensaje cuando se pregunta por la sucursal. Variables: {'${branchList}'}" />
                    </label>
                    <textarea
                      value={config.orderSummaryBranchQuestionMessage || ''}
                      onChange={(e) => setConfig({ ...config, orderSummaryBranchQuestionMessage: e.target.value })}
                      rows={3}
                      className="w-full px-4 py-3 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary text-sm resize-y"
                      placeholder="**📍 ¿En qué sucursal deseas recibir tu pedido?**..."
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2">
                      Mensaje cuando se Requieren Productos
                      <InfoTooltip content="Mensaje cuando el usuario no ha indicado productos" />
                    </label>
                    <textarea
                      value={config.productsRequiredMessage || ''}
                      onChange={(e) => setConfig({ ...config, productsRequiredMessage: e.target.value })}
                      rows={2}
                      className="w-full px-4 py-3 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary text-sm resize-y"
                      placeholder="Por favor, indica los productos que deseas ordenar."
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2">
                      Mensaje cuando No se Encuentran Productos
                      <InfoTooltip content="Mensaje cuando los productos mencionados no se encuentran" />
                    </label>
                    <textarea
                      value={config.productsNotFoundMessage || ''}
                      onChange={(e) => setConfig({ ...config, productsNotFoundMessage: e.target.value })}
                      rows={2}
                      className="w-full px-4 py-3 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary text-sm resize-y"
                      placeholder="❌ No pude encontrar los productos mencionados..."
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2">
                      Mensaje de Error al Preparar Pedido
                      <InfoTooltip content="Mensaje cuando hay error al preparar pedido. Variables: {'${error}'}" />
                    </label>
                    <textarea
                      value={config.orderPreparationErrorMessage || ''}
                      onChange={(e) => setConfig({ ...config, orderPreparationErrorMessage: e.target.value })}
                      rows={2}
                      className="w-full px-4 py-3 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary text-sm resize-y"
                      placeholder="❌ Error al preparar el pedido..."
                    />
                  </div>
                </div>

                {/* Payment Methods Messages */}
                <div className="space-y-4">
                  <h3 className="text-md font-semibold text-text-primary border-b border-border pb-2">Mensajes de Métodos de Pago</h3>
                  
                  <div>
                    <label className="block text-sm font-medium mb-2">
                      Título de Métodos de Pago Disponibles
                      <InfoTooltip content="Título principal cuando se muestran métodos de pago" />
                    </label>
                    <input
                      type="text"
                      value={config.paymentMethodsAvailableTitle || ''}
                      onChange={(e) => setConfig({ ...config, paymentMethodsAvailableTitle: e.target.value })}
                      className="w-full px-4 py-2 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary text-sm"
                      placeholder="💳 Métodos de Pago Disponibles:"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2">
                      Título de Métodos QR
                      <InfoTooltip content="Título para la sección de métodos QR" />
                    </label>
                    <input
                      type="text"
                      value={config.paymentMethodsQRTitle || ''}
                      onChange={(e) => setConfig({ ...config, paymentMethodsQRTitle: e.target.value })}
                      className="w-full px-4 py-2 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary text-sm"
                      placeholder="📱 QR Code:"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2">
                      Título de Transferencias Bancarias
                      <InfoTooltip content="Título para la sección de transferencias bancarias" />
                    </label>
                    <input
                      type="text"
                      value={config.paymentMethodsBankTitle || ''}
                      onChange={(e) => setConfig({ ...config, paymentMethodsBankTitle: e.target.value })}
                      className="w-full px-4 py-2 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary text-sm"
                      placeholder="🏦 Transferencia Bancaria:"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2">
                      Mensaje cuando No Hay Métodos de Pago
                      <InfoTooltip content="Mensaje cuando no hay métodos de pago disponibles" />
                    </label>
                    <textarea
                      value={config.paymentMethodsNotFoundMessage || ''}
                      onChange={(e) => setConfig({ ...config, paymentMethodsNotFoundMessage: e.target.value })}
                      rows={2}
                      className="w-full px-4 py-3 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary text-sm resize-y"
                      placeholder="No hay métodos de pago disponibles en este momento."
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2">
                      Mensaje de Confirmación de Pago
                      <InfoTooltip content="Mensaje final cuando se envían métodos de pago" />
                    </label>
                    <textarea
                      value={config.paymentConfirmationMessage || ''}
                      onChange={(e) => setConfig({ ...config, paymentConfirmationMessage: e.target.value })}
                      rows={2}
                      className="w-full px-4 py-3 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary text-sm resize-y"
                      placeholder="¿Con qué método deseas pagar? 😊"
                    />
                  </div>
                </div>

                {/* General Messages */}
                <div className="space-y-4">
                  <h3 className="text-md font-semibold text-text-primary border-b border-border pb-2">Mensajes Generales</h3>
                  
                  <div>
                    <label className="block text-sm font-medium mb-2">
                      Mensaje de Error General
                      <InfoTooltip content="Mensaje genérico de error. Variables: {'${error}'}" />
                    </label>
                    <textarea
                      value={config.generalErrorMessage || ''}
                      onChange={(e) => setConfig({ ...config, generalErrorMessage: e.target.value })}
                      rows={2}
                      className="w-full px-4 py-3 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary text-sm resize-y"
                      placeholder="❌ Lo siento, hubo un error..."
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2">
                      Mensaje cuando No se Encuentra Sucursal
                      <InfoTooltip content="Mensaje cuando la sucursal mencionada no existe. Variables: {'${branchName}'}" />
                    </label>
                    <textarea
                      value={config.branchNotFoundMessage || ''}
                      onChange={(e) => setConfig({ ...config, branchNotFoundMessage: e.target.value })}
                      rows={3}
                      className="w-full px-4 py-3 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary text-sm resize-y"
                      placeholder="❌ No encontré la sucursal..."
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2">
                      Mensaje de Ubicación por Defecto
                      <InfoTooltip content="Mensaje cuando el usuario pregunta por ubicación sin compartirla" />
                    </label>
                    <textarea
                      value={config.locationDefaultMessage || ''}
                      onChange={(e) => setConfig({ ...config, locationDefaultMessage: e.target.value })}
                      rows={8}
                      className="w-full px-4 py-3 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary text-sm resize-y"
                      placeholder="Para mostrarte la **ubicación más cercana**..."
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2">
                      Mensaje de Sucursal Más Cercana
                      <InfoTooltip content="Mensaje cuando se encuentra la sucursal más cercana" />
                    </label>
                    <textarea
                      value={config.nearestBranchMessage || ''}
                      onChange={(e) => setConfig({ ...config, nearestBranchMessage: e.target.value })}
                      rows={2}
                      className="w-full px-4 py-3 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary text-sm resize-y"
                      placeholder="📍 Sucursal más cercana a tu ubicación:"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Save Button */}
          <div className="flex items-center justify-between p-4 bg-panel border border-border rounded-lg">
            <div className="flex items-center gap-2">
              {saveSuccess && (
                <div className="flex items-center gap-2 text-green-500">
                  <CheckCircle2 size={18} />
                  <span className="text-sm">Configuración guardada exitosamente</span>
                </div>
              )}
            </div>
            <button
              onClick={handleSave}
              disabled={saving}
              className="px-6 py-3 bg-primary text-white rounded-lg hover:bg-primary/90 disabled:opacity-50 flex items-center gap-2 transition-colors font-medium"
            >
              {saving ? (
                <>
                  <Loader2 size={18} className="animate-spin" />
                  <span>Guardando...</span>
                </>
              ) : (
                <>
                  <Save size={18} />
                  <span>Guardar Configuración</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* FAQ Tab */}
      {activeTab === 'faq' && (
        <div className="space-y-6">
          {/* Add New FAQ */}
          <div className="bg-panel border border-border rounded-lg p-6">
            <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <Plus size={20} className="text-primary" />
              Nueva Pregunta Frecuente
            </h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">Pregunta</label>
                <input
                  type="text"
                  value={newFaq.question || ''}
                  onChange={(e) => setNewFaq({ ...newFaq, question: e.target.value })}
                  className="w-full px-4 py-2 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                  placeholder="¿Cuál es tu pregunta?"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Respuesta</label>
                <textarea
                  value={newFaq.answer || ''}
                  onChange={(e) => setNewFaq({ ...newFaq, answer: e.target.value })}
                  rows={4}
                  className="w-full px-4 py-2 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary resize-y"
                  placeholder="Escribe la respuesta..."
                />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Categoría (opcional)</label>
                  <input
                    type="text"
                    value={newFaq.category || ''}
                    onChange={(e) => setNewFaq({ ...newFaq, category: e.target.value })}
                    className="w-full px-4 py-2 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                    placeholder="Ej: productos, pagos, envíos"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Orden</label>
                  <input
                    type="number"
                    value={newFaq.order || 0}
                    onChange={(e) => setNewFaq({ ...newFaq, order: parseInt(e.target.value) || 0 })}
                    className="w-full px-4 py-2 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>
              </div>
              <button
                onClick={handleCreateFaq}
                disabled={!newFaq.question || !newFaq.answer}
                className="px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary/90 disabled:opacity-50 flex items-center gap-2 transition-colors"
              >
                <Plus size={18} />
                <span>Crear FAQ</span>
              </button>
            </div>
          </div>

          {/* FAQs List */}
          <div className="space-y-4">
            {faqs.length === 0 ? (
              <div className="text-center py-12 text-text-secondary">
                <HelpCircle size={48} className="mx-auto mb-4 opacity-50" />
                <p>No hay FAQs creadas aún</p>
              </div>
            ) : (
              faqs.map((faq) => (
                <div
                  key={faq.id}
                  className="bg-panel border border-border rounded-lg p-6 hover:border-primary/50 transition-colors"
                >
                  {editingFaq?.id === faq.id ? (
                    <div className="space-y-4">
                      <div>
                        <label className="block text-sm font-medium mb-2">Pregunta</label>
                        <input
                          type="text"
                          value={editingFaq.question}
                          onChange={(e) => setEditingFaq({ ...editingFaq, question: e.target.value })}
                          className="w-full px-4 py-2 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium mb-2">Respuesta</label>
                        <textarea
                          value={editingFaq.answer}
                          onChange={(e) => setEditingFaq({ ...editingFaq, answer: e.target.value })}
                          rows={4}
                          className="w-full px-4 py-2 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary resize-y"
                        />
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleUpdateFaq(faq.id, editingFaq)}
                          className="px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary/90 transition-colors"
                        >
                          Guardar
                        </button>
                        <button
                          onClick={() => setEditingFaq(null)}
                          className="px-4 py-2 bg-background border border-border rounded-lg hover:bg-background/80 transition-colors"
                        >
                          Cancelar
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex-1">
                          <h3 className="font-semibold text-text-primary mb-1">{faq.question}</h3>
                          <p className="text-sm text-text-secondary whitespace-pre-wrap">{faq.answer}</p>
                          {faq.category && (
                            <span className="inline-block mt-2 px-2 py-1 text-xs bg-secondary text-text rounded">
                              {faq.category}
                            </span>
                          )}
                        </div>
                        <div className="flex gap-2 ml-4">
                          <label className="relative inline-flex items-center cursor-pointer">
                            <input
                              type="checkbox"
                              checked={faq.isActive}
                              onChange={(e) => handleUpdateFaq(faq.id, { isActive: e.target.checked })}
                              className="sr-only peer"
                            />
                            <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary/20 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
                          </label>
                          <button
                            onClick={() => setEditingFaq(faq)}
                            className="px-3 py-1 text-sm bg-secondary text-text rounded-lg hover:bg-secondary/80 transition-colors"
                          >
                            Editar
                          </button>
                          <button
                            onClick={() => handleDeleteFaq(faq.id)}
                            className="px-3 py-1 text-sm bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors"
                          >
                            <X size={16} />
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

