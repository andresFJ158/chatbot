'use client';

import { Contact } from '@/types/crm';
import { Phone, Mail, MapPin, Calendar, MessageSquare, ShoppingCart, User } from 'lucide-react';
import { PhaseBadge } from './PhaseBadge';
import { RatingBadge } from './RatingBadge';
import { formatDistanceToNow, format } from 'date-fns';

interface ContactCardProps {
  contact: Contact;
  onClick?: () => void;
  className?: string;
}

export function ContactCard({ contact, onClick, className = '' }: ContactCardProps) {
  const formatDate = (dateString?: string) => {
    if (!dateString) return 'N/A';
    try {
      return formatDistanceToNow(new Date(dateString), { addSuffix: true });
    } catch {
      try {
        return format(new Date(dateString), 'dd/MM/yyyy');
      } catch {
        return dateString;
      }
    }
  };

  return (
    <div
      onClick={onClick}
      className={`bg-panel border border-border rounded-lg p-4 hover:shadow-md transition-all cursor-pointer ${className}`}
    >
      <div className="flex items-start justify-between mb-3">
        <div className="flex-1">
          <h3 className="font-semibold text-text-primary mb-1">
            {contact.name} {contact.lastName || ''}
          </h3>
          <div className="flex items-center gap-2 flex-wrap">
            <PhaseBadge phase={contact.crmPhase || 'informacion'} />
            {contact.rating && <RatingBadge rating={contact.rating} />}
          </div>
        </div>
      </div>

      <div className="space-y-2 text-sm text-text-secondary">
        {contact.phone && (
          <div className="flex items-center gap-2">
            <Phone size={14} />
            <span>{contact.phone}</span>
          </div>
        )}
        {contact.email && (
          <div className="flex items-center gap-2">
            <Mail size={14} />
            <span className="truncate">{contact.email}</span>
          </div>
        )}
        {contact.city && (
          <div className="flex items-center gap-2">
            <MapPin size={14} />
            <span>{contact.city}</span>
          </div>
        )}
        {contact.assignedAgent && (
          <div className="flex items-center gap-2">
            <User size={14} />
            <span>Asignado: {contact.assignedAgent.name}</span>
          </div>
        )}
        {contact.nextContactDate && (
          <div className="flex items-center gap-2 text-orange-600">
            <Calendar size={14} />
            <span>Recontacto: {formatDate(contact.nextContactDate)}</span>
          </div>
        )}
      </div>

      <div className="flex items-center gap-4 mt-3 pt-3 border-t border-border text-xs text-text-secondary">
        <div className="flex items-center gap-1">
          <MessageSquare size={12} />
          <span>{contact._count?.conversations || 0} conversaciones</span>
        </div>
        <div className="flex items-center gap-1">
          <ShoppingCart size={12} />
          <span>{contact._count?.orders || 0} pedidos</span>
        </div>
        {contact.lastInteraction && (
          <div className="ml-auto">
            Última interacción: {formatDate(contact.lastInteraction)}
          </div>
        )}
      </div>
    </div>
  );
}

