export interface Contact {
  id: string;
  phone: string;
  name: string;
  lastName?: string;
  email?: string;
  city?: string;
  tags: string[];
  crmPhase?: string;
  rating?: string;
  assignedAgentId?: string;
  assignedAgent?: {
    id: string;
    name: string;
    email: string;
  };
  lastInteraction?: string;
  nextContactDate?: string;
  createdAt: string;
  updatedAt: string;
  _count: {
    conversations: number;
    orders: number;
  };
}

export interface Agent {
  id: string;
  name: string;
  email: string;
}

export interface CrmStats {
  total: number;
  byPhase: Record<string, number>;
  byRating: Record<string, number>;
  forRecontact: number;
}

export const CRM_PHASES = [
  { value: 'informacion', label: 'Información', color: 'bg-gray-100 text-gray-700' },
  { value: 'interesado', label: 'Interesado', color: 'bg-blue-100 text-blue-700' },
  { value: 'cotizado', label: 'Cotizado', color: 'bg-yellow-100 text-yellow-700' },
  { value: 'cliente', label: 'Cliente', color: 'bg-green-100 text-green-700' },
  { value: 'seguimiento', label: 'Seguimiento', color: 'bg-purple-100 text-purple-700' },
  { value: 'inactivo', label: 'Inactivo', color: 'bg-red-100 text-red-700' },
] as const;

export const RATINGS = [
  { value: 'frio', label: 'Frío', color: 'bg-blue-100 text-blue-700' },
  { value: 'tibio', label: 'Tibio', color: 'bg-yellow-100 text-yellow-700' },
  { value: 'caliente', label: 'Caliente', color: 'bg-red-100 text-red-700' },
] as const;

