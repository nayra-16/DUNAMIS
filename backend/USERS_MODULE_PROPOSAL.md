# Proposition d'Architecture - Module USERS (E-Commerce DUNAMIS)

## 📋 Contexte : Plateforme E-Commerce

DUNAMIS est un **site e-commerce** (pas un ERP). Le module USERS gère exclusivement :
- Comptes, profils, informations personnelles
- Adresses de livraison/facturation
- Statuts des comptes (actif, suspendu, supprimé)
- Rôles et permissions (back-office vs client)
- Relations nécessaires avec les modules métiers (commandes, panier, paiements, livraison, SAV)

**Hors périmètre USERS** (gérés par leurs modules respectifs) :
- Panier, Commandes, Paiements, Produits, Avis, Livraison, SAV, Notifications

---

## 🏗️ Audit Architecture Existante

### Rôles Prisma Actuels (10)
```prisma
enum Role {
  CLIENT
  ADMIN
  DIRECTION
  CONSEILLER
  COMMERCIAL
  STOCK_MANAGER
  RELAY_AGENT
  DELIVERY_AGENT
  TECHNICIAN
  TECH_LEAD
}
```

### Mapping Rôles E-Commerce → Prisma

| Rôle Métier E-Commerce | Rôle Prisma | Existant ? | Niveau | Description |
|------------------------|-------------|------------|--------|-------------|
| **ADMIN** | `ADMIN` | ✅ | 100 | Super-admin, accès total |
| **DIRECTION** | `DIRECTION` | ✅ | 40 | Rapports, analytics, gestion users, settings |
| **RESPONSABLE COMMERCIAL** | `COMMERCIAL` | ✅ | 20 | Catalogue, promos, commandes, clients |
| **GESTIONNAIRE DE STOCK** | `STOCK_MANAGER` | ✅ | 20 | Inventaire, réappro, mouvements stock |
| **RESPONSABLE LOGISTIQUE** | **`LOGISTICS_MANAGER`** | ❌ **NOUVEAU** | 30 | Livraisons, relais, transporteurs, tournées |
| **SERVICE CLIENT** | `CONSEILLER` | ✅ | 20 | Support, tickets, retours, réclamations |
| **COMPTABLE** | **`ACCOUNTANT`** | ❌ **NOUVEAU** | 20 | Factures, paiements, remboursements, compta |
| **LIVREUR** | `DELIVERY_AGENT` | ✅ | 10 | Tournées, preuves livraison, colis |
| **CLIENT** | `CLIENT` | ✅ | 0 | Compte personnel, commandes, adresses |

### ⚠️ Migrations Prisma Requises (2 rôles à ajouter)
```prisma
enum Role {
  CLIENT
  ADMIN
  DIRECTION
  CONSEILLER
  COMMERCIAL
  STOCK_MANAGER
  RELAY_AGENT        // Agent point relais AFRICARELAY (opérationnel)
  DELIVERY_AGENT     // Livreur
  TECHNICIAN         // Technicien SAV (opérationnel)
  TECH_LEAD          // Chef technique SAV (opérationnel)
  LOGISTICS_MANAGER  // NOUVEAU - Responsable Logistique e-commerce
  ACCOUNTANT         // NOUVEAU - Comptable e-commerce
}
```

**Note** : `RELAY_AGENT`, `TECHNICIAN`, `TECH_LEAD` sont des rôles **opérationnels terrain** (AFRICARELAY/SAV), pas des rôles back-office de gestion. Ils restent dans Prisma pour les modules Livraison/SAV mais n'ont pas d'accès au back-office users.

### Hiérarchie des Rôles (Back-Office + Client)
```typescript
const ROLE_HIERARCHY: Record<Role, number> = {
  // Client
  CLIENT: 0,
  
  // Opérationnels terrain (pas d'accès back-office users)
  RELAY_AGENT: 10,
  DELIVERY_AGENT: 10,
  TECHNICIAN: 10,
  
  // Back-office niveau 1
  CONSEILLER: 20,       // Service Client
  COMMERCIAL: 20,       // Responsable Commercial
  STOCK_MANAGER: 20,    // Gestionnaire Stock
  ACCOUNTANT: 20,       // Comptable (NOUVEAU)
  
  // Back-office niveau 2
  TECH_LEAD: 30,        // Chef technique SAV
  LOGISTICS_MANAGER: 30,// Responsable Logistique (NOUVEAU)
  
  // Direction
  DIRECTION: 40,
  
  // Admin
  ADMIN: 100,
};
```

### Permissions par Rôle (Back-Office E-Commerce)
```typescript
const ROLE_PERMISSIONS: Record<Role, string[]> = {
  // Accès total
  ADMIN: ['*'],

  // Direction - Pilotage
  DIRECTION: [
    'read:all',
    'write:reports',
    'read:analytics',
    'manage:users',
    'manage:settings',
  ],

  // Nouveaux rôles back-office
  LOGISTICS_MANAGER: [
    'read:deliveries',
    'write:deliveries',
    'read:relays',
    'write:relays',
    'read:carriers',
    'write:carriers',
    'read:delivery-zones',
    'write:delivery-zones',
    'read:own',
    'write:own',
  ],

  ACCOUNTANT: [
    'read:orders',
    'read:payments',
    'write:payments',
    'read:refunds',
    'write:refunds',
    'read:invoices',
    'write:invoices',
    'read:accounting-exports',
    'read:own',
    'write:own',
  ],

  // Rôles back-office existants
  COMMERCIAL: [
    'read:products',
    'write:products',
    'read:categories',
    'write:categories',
    'read:orders',
    'write:orders',
    'read:clients',
    'write:clients',
    'read:promotions',
    'write:promotions',
    'read:own',
    'write:own',
  ],

  STOCK_MANAGER: [
    'read:products',
    'write:inventory',
    'read:orders',
    'read:suppliers',
    'write:suppliers',
    'read:purchase-orders',
    'write:purchase-orders',
    'write:stock-movements',
    'read:own',
    'write:own',
  ],

  CONSEILLER: [
    'read:clients',
    'write:clients',
    'read:orders',
    'read:returns',
    'write:returns',
    'read:sav-tickets',
    'write:sav-tickets',
    'read:products',
    'read:own',
    'write:own',
  ],

  // Opérationnels terrain (accès modules métiers, PAS back-office users)
  DELIVERY_AGENT: [
    'read:deliveries',
    'write:deliveries',
    'read:packages',
    'read:own',
    'write:own',
  ],

  RELAY_AGENT: [
    'read:packages',
    'write:packages',
    'read:relays',
    'read:handovers',
    'write:handovers',
    'read:own',
    'write:own',
  ],

  TECHNICIAN: [
    'read:sav-tickets',
    'write:sav-tickets',
    'read:products',
    'read:interventions',
    'write:interventions',
    'read:own',
    'write:own',
  ],

  TECH_LEAD: [
    'read:sav-tickets',
    'write:sav-tickets',
    'manage:technicians',
    'read:products',
    'read:interventions',
    'write:interventions',
    'read:warranties',
    'read:own',
    'write:own',
  ],

  // Client final
  CLIENT: [
    'read:own',
    'write:own',
  ],
};
```

---

## 🎯 Périmètre Module USERS (E-Commerce)

### Fonctionnalités Core

| Domaine | Fonctionnalités | Endpoint |
|---------|-----------------|----------|
| **Profil Client** | Mon profil, mes adresses, mes préférences | `/api/auth/me` (existant) |
| **Gestion Comptes (Admin)** | Liste, détail, création, modification, statut, rôle, suppression | `/api/users` |
| **Adresses** | CRUD adresses livraison/facturation, défaut | `/api/users/me/addresses` |
| **Statuts Compte** | Activation, suspension (motif requis), réactivation, suppression logique | `/api/users/:id/status` |
| **Rôles & Permissions** | Attribution rôles (hiérarchie), permissions effectives | `/api/users/:id/role` |
| **Historique & Audit** | Audit logs, historique statuts, historique rôles | `/api/users/:id/*-history` |
| **Export / Bulk** | Export CSV (admin), actions groupées (admin) | `/api/users/export`, `/api/users/bulk` |

### Séparation Claire : Back-Office vs Client

| Fonctionnalité | Client (`/api/auth/*`) | Back-Office (`/api/users/*`) |
|----------------|------------------------|------------------------------|
| Voir mon profil | ✅ `GET /auth/me` | ❌ |
| Modifier mon profil | ✅ `PUT /auth/me` | ❌ |
| Mes adresses | ✅ `GET/POST/PUT/DELETE /auth/me/addresses` | ❌ |
| Changer mon mot de passe | ✅ `PUT /auth/password` | ❌ |
| Voir mes commandes | ❌ (module Orders) | ❌ |
| **Voir tous les users** | ❌ | ✅ `GET /users` (selon rôle) |
| **Modifier un user** | ❌ | ✅ `PUT /users/:id` (admin/direction) |
| **Changer statut user** | ❌ | ✅ `PATCH /users/:id/status` (admin/direction) |
| **Changer rôle user** | ❌ | ✅ `PATCH /users/:id/role` (admin only) |
| **Supprimer user** | ❌ | ✅ `DELETE /users/:id` (admin only) |
| **Audit / Historique** | ❌ | ✅ `GET /users/:id/*-history` (admin/direction) |
| **Export users** | ❌ | ✅ `GET /users/export` (admin/direction) |

---

## 📐 Architecture Technique

### Structure Fichiers
```
src/modules/users/
├── users.types.ts            # DTOs, interfaces, types
├── users.validators.ts       # Schémas Zod (filtres, update, status, role, address)
├── users.events.ts           # Événements pour module NOTIFICATIONS futur
├── users.service.ts          # Logique métier
├── users.controller.ts       # Contrôleur HTTP
├── users.routes.ts           # Routes + middleware RBAC + Swagger
├── addresses.service.ts      # Service adresses (réutilisable)
├── addresses.controller.ts   # Contrôleur adresses
├── addresses.routes.ts       # Routes adresses
└── index.ts                  # Export barrel
```

### Nouveaux Modèles Prisma (Migration)

#### UserStatusHistory - Historique statuts compte
```prisma
model UserStatusHistory {
  id        String       @id @default(cuid())
  userId    String
  oldStatus UserStatus
  newStatus UserStatus
  reason    String       // OBLIGATOIRE pour suspension/suppression
  changedBy String       // ID admin auteur
  metadata  Json?        // IP, user-agent, endpoint
  createdAt DateTime     @default(now())
  user      User         @relation(fields: [userId], references: [id], onDelete: Cascade)
  changedByUser User     @relation("StatusChangedBy", fields: [changedBy], references: [id])

  @@index([userId])
  @@index([createdAt])
  @@index([changedBy])
  @@map("user_status_history")
}
```

#### UserRoleHistory - Historique rôles
```prisma
model UserRoleHistory {
  id        String   @id @default(cuid())
  userId    String
  oldRole   Role
  newRole   Role
  changedBy String
  reason    String?
  metadata  Json?
  createdAt DateTime @default(now())
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  changedByUser User @relation("RoleChangedBy", fields: [changedBy], references: [id])

  @@index([userId])
  @@index([createdAt])
  @@index([changedBy])
  @@map("user_role_history")
}
```

### Endpoints `/api/users` (Back-Office)

| Méthode | Endpoint | Description | Rôles Autorisés |
|---------|----------|-------------|-----------------|
| GET | `/` | Liste paginée + filtres + recherche | ADMIN, DIRECTION, COMMERCIAL, STOCK_MANAGER, ACCOUNTANT, LOGISTICS_MANAGER, CONSEILLER |
| GET | `/:id` | Détail user + relations (selon rôle) | Même + ownership |
| POST | `/` | Créer user (staff) | ADMIN, DIRECTION |
| PUT | `/:id` | Modifier infos de base | ADMIN, DIRECTION + ownership |
| PATCH | `/:id/status` | Changer statut (ACTIVE/SUSPENDED/DELETED) | ADMIN, DIRECTION |
| PATCH | `/:id/role` | Changer rôle | ADMIN seulement |
| DELETE | `/:id` | Suppression logique (soft delete) | ADMIN seulement |
| GET | `/:id/audit-logs` | Audit logs existants | ADMIN, DIRECTION |
| GET | `/:id/status-history` | Historique statuts | ADMIN, DIRECTION |
| GET | `/:id/role-history` | Historique rôles | ADMIN, DIRECTION |
| GET | `/export` | Export CSV/Excel | ADMIN, DIRECTION |
| POST | `/bulk` | Actions groupées | ADMIN seulement |

### Endpoints `/api/users/me/addresses` (Client)

| Méthode | Endpoint | Description |
|---------|----------|-------------|
| GET | `/` | Mes adresses |
| POST | `/` | Ajouter adresse |
| PUT | `/:id` | Modifier adresse |
| DELETE | `/:id` | Supprimer adresse |
| PATCH | `/:id/default` | Définir par défaut |

---

## 🔐 Matrice Permissions (Back-Office Users)

| Action | ADMIN | DIRECTION | LOGISTICS_MGR | ACCOUNTANT | STOCK_MGR | COMMERCIAL | CONSEILLER | LIVREUR | CLIENT |
|--------|-------|-----------|---------------|------------|-----------|------------|------------|---------|--------|
| Liste users | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ |
| Voir user (tous) | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Voir client (affecté) | ✅ | ✅ | ❌ | ❌ | ❌ | ✅¹ | ✅¹ | ❌ | ❌ |
| Créer staff | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Modifier user | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Changer statut | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Changer rôle | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Supprimer user | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Audit/Historique | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Export | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Bulk actions | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| **Mes adresses** | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |

¹ **COMMERCIAL/CONSEILLER** : Voient seulement les **clients affectés** à leurs responsabilités (commandes gérées, tickets SAV assignés).

---

## 🛡️ Règles Métier Critiques

### 1. Hiérarchie Rôles (Anti Auto-Promotion)
```typescript
canAssignRole(requester: AuthUser, targetRole: Role): boolean {
  // Un rôle ne peut assigner que des rôles INFÉRIEURS
  return ROLE_HIERARCHY[requester.role] > ROLE_HIERARCHY[targetRole];
}

// ADMIN (100) → peut tout assigner sauf ADMIN
// DIRECTION (40) → jusqu'à LOGISTICS_MANAGER (30)
// LOGISTICS_MANAGER (30) → jusqu'à STOCK_MANAGER (20)
// COMMERCIAL (20) → NE PEUT PAS assigner de rôles
```

### 2. Transitions Statut Valides
```
ACTIVE ←→ SUSPENDED (réversible, motif obligatoire)
ACTIVE → DELETED (soft delete, irréversible, motif, protection dernier admin)
SUSPENDED → DELETED (soft delete, motif)
SUSPENDED → ACTIVE (réactivation, motif optionnel)
PENDING_VERIFICATION → ACTIVE (auto après vérif email)
DELETED → (aucune transition - compte archivé)
```

### 3. Protection Dernier ADMIN
```typescript
if (targetUser.role === Role.ADMIN) {
  const adminCount = await prisma.user.count({
    where: { role: Role.ADMIN, status: { not: UserStatus.DELETED } }
  });
  if (adminCount <= 1) throw new AppError('Dernier admin protégé', 403, 'LAST_ADMIN_PROTECTION');
}
```

### 4. Traçabilité Obligatoire
```typescript
// Tout changement statut → UserStatusHistory (reason OBLIGATOIRE)
await prisma.userStatusHistory.create({
  data: { userId, oldStatus, newStatus, reason, changedBy: requester.id, metadata }
});

// Tout changement rôle → UserRoleHistory
await prisma.userRoleHistory.create({
  data: { userId, oldRole, newRole, reason, changedBy: requester.id, metadata }
});

// Aussi dans AuditLog existant
await prisma.auditLog.create({ ... });
```

### 5. Événements pour Module NOTIFICATIONS Futur
```typescript
enum UserEventType {
  USER_CREATED = 'user.created',
  USER_UPDATED = 'user.updated',
  USER_STATUS_CHANGED = 'user.status_changed',
  USER_ROLE_CHANGED = 'user.role_changed',
  USER_DELETED = 'user.deleted',
  ADDRESS_ADDED = 'user.address_added',
  ADDRESS_UPDATED = 'user.address_updated',
  ADDRESS_DELETED = 'user.address_deleted',
}

// Payload standardisé
interface UserEventPayload {
  eventId: string;
  type: UserEventType;
  timestamp: Date;
  userId: string;        // Concerné
  actorId: string;       // Auteur
  actorRole: Role;
  data: Record<string, unknown>;
  suggestedChannels: NotificationChannel[];
  priority: 'low' | 'normal' | 'high' | 'urgent';
}
```

---

## 📝 Validateurs (Extrait)

```typescript
// Filtres liste back-office
const userFiltersSchema = z.object({
  query: z.object({
    search: z.string().optional(),           // nom, email, téléphone
    role: z.nativeEnum(Role).optional(),
    status: z.nativeEnum(UserStatus).optional(),
    emailVerified: z.coerce.boolean().optional(),
    hasOrders: z.coerce.boolean().optional(), // clients avec/sans commandes
    dateFrom: z.string().datetime().optional(),
    dateTo: z.string().datetime().optional(),
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(20),
    sortBy: z.enum(['createdAt', 'email', 'firstName', 'lastName', 'role', 'status']).default('createdAt'),
    sortOrder: z.enum(['asc', 'desc']).default('desc'),
  }),
});

// Changement statut - MOTIF OBLIGATOIRE (min 5 chars)
const updateStatusSchema = z.object({
  body: z.object({
    status: z.nativeEnum(UserStatus),
    reason: z.string().min(5, 'Motif requis (min 5 caractères)').max(500),
  }),
  params: z.object({ id: z.string().cuid() }),
});

// Changement rôle - ADMIN seulement, validation hiérarchie dans service
const updateRoleSchema = z.object({
  body: z.object({
    role: z.nativeEnum(Role),
    reason: z.string().max(500).optional(),
  }),
  params: z.object({ id: z.string().cuid() }),
});

// Suppression - confirmation explicite
const deleteUserSchema = z.object({
  body: z.object({
    confirm: z.literal(true, { errorMap: () => ({ message: 'Confirmation requise' }) }),
    reason: z.string().min(5).max(500).optional(),
  }),
  params: z.object({ id: z.string().cuid() }),
});

// Adresses client
const addressSchema = z.object({
  body: z.object({
    label: z.string().min(1).max(50),           // "Domicile", "Bureau"
    firstName: z.string().min(1).max(50),
    lastName: z.string().min(1).max(50),
    phone: z.string().regex(REGEX.PHONE_TG),
    line1: z.string().min(1).max(200),
    line2: z.string().max(200).optional(),
    city: z.string().min(1).max(100),
    commune: z.string().min(1).max(100),
    region: z.string().min(1).max(100),
    country: z.string().length(2).default('TG'),
    isDefault: z.boolean().default(false),
    latitude: z.number().min(-90).max(90).optional(),
    longitude: z.number().min(-180).max(180).optional(),
  }),
});
```

---

## ✅ Tests à Implémenter

### Tests Unitaires Service
- [ ] `findAll` : filtres, pagination, recherche, contrôle accès par rôle
- [ ] `findById` : permissions (admin voit tous, commercial/conseiller voient clients affectés)
- [ ] `create` : création staff, validation rôle hiérarchie
- [ ] `update` : champs autorisés, ownership
- [ ] `updateStatus` : transitions valides/invalides, motif obligatoire, historique, événements
- [ ] `updateRole` : hiérarchie, admin seulement, historique, événements
- [ ] `delete` : protection dernier admin, soft delete, événements
- [ ] `getStatusHistory` / `getRoleHistory` / `getAuditLogs` : pagination
- [ ] `export` / `bulkAction` : architecture, permissions, confirmations
- [ ] Adresses : CRUD complet, défaut unique, validation téléphone Togo

### Tests Intégration Routes
- [ ] GET `/api/users` : pagination, recherche, filtres, permissions 7 rôles back-office
- [ ] GET/POST/PUT/DELETE `/api/users/me/addresses` : client authentifié
- [ ] GET `/api/users/:id` : accès selon rôle + ownership
- [ ] POST `/api/users` : création staff (admin/direction)
- [ ] PUT/PATCH/DELETE `/api/users/:id` : modifications, protections
- [ ] GET `/api/users/:id/*-history` : historiques
- [ ] GET `/api/users/export` + POST `/api/users/bulk` : admin only

### Tests RBAC (Matrice 9 Rôles)
- [ ] ADMIN : accès total users + adresses propres
- [ ] DIRECTION : lecture tous (sauf ADMIN), écriture users, pas rôle, pas bulk
- [ ] LOGISTICS_MANAGER/ACCOUNTANT/STOCK_MANAGER/COMMERCIAL/CONSEILLER : liste users, propre profil + adresses
- [ ] COMMERCIAL/CONSEILLER : + clients affectés (commandes/tickets)
- [ ] LIVREUR : propre profil + adresses seulement
- [ ] CLIENT : `/api/auth/me` + `/api/users/me/addresses` seulement
- [ ] Hiérarchie rôles respectée (pas d'auto-promotion)
- [ ] Dernier admin protégé
- [ ] Transitions statut invalides rejetées
- [ ] Motif obligatoire suspension/suppression

---

## 🔄 Intégration Modules Existant (Relations Uniquement)

| Module | Relation User | Géré par |
|--------|---------------|----------|
| **Auth** | Profil, mot de passe, sessions, email/phone verified | Auth (existant) |
| **Orders** | `user.orders[]` - Client passe commande | Orders |
| **Payments** | Via Orders - Paiements client | Payments |
| **Cart** | `user.cart` - Panier actif | Cart |
| **Addresses** | `user.addresses[]` - Adresses livraison/facturation | **Users** (nouveau) |
| **Deliveries** | `user.deliveries[]` - Livraisons (si livreur) | Deliveries |
| **Returns** | `user.returns[]` - Retours client | Returns |
| **SAV** | `user.savTickets[]` / `user.assignedTickets[]` | SAV |
| **Notifications** | `user.notifications[]` - Notifs reçues | Notifications (futur) |
| **Audit** | `user.auditLogs[]` - Traçabilité actions | Audit (existant) |

**Principe** : USERS gère la relation `addresses` (CRUD). Les autres modules lisent `user.addresses` pour livraison/facturation.

---

## 📦 Plan d'Implémentation

### Phase 0 : Migration Prisma (30 min)
1. Ajouter `LOGISTICS_MANAGER` et `ACCOUNTANT` à l'enum `Role`
2. Créer modèles `UserStatusHistory` et `UserRoleHistory`
3. Générer/appliquer migration
4. Mettre à jour `ROLE_HIERARCHY` et `ROLE_PERMISSIONS` dans `rbac.ts`

### Phase 1 : Structure Base (1-2h)
1. `users.types.ts` - DTOs, interfaces
2. `users.validators.ts` - Schémas Zod (users + addresses)
3. `users.events.ts` - Event emitter pour notifications
4. `addresses.service.ts` / `addresses.controller.ts` / `addresses.routes.ts`
5. `users.service.ts` / `users.controller.ts` / `users.routes.ts`
6. `index.ts` + enregistrement `app.ts`

### Phase 2 : Logique Métier (2-3h)
1. `findAll` avec filtres/pagination/recherche + contrôle accès par rôle
2. `findById` avec permissions + `buildUserDto` (relations selon rôle)
3. `create` (staff) + `update` (infos base) + ownership
4. `updateStatus` : transitions, motif, historique, événements
5. `updateRole` : hiérarchie, admin only, historique, événements
6. `delete` : protection dernier admin, soft delete, événements
7. Historiques : `getStatusHistory`, `getRoleHistory`, `getAuditLogs`
8. `export` (CSV) + `bulkAction` (architecture)
9. Adresses : CRUD complet, défaut unique, validation

### Phase 3 : Tests & Documentation (2-3h)
1. Tests unitaires (>80% coverage)
2. Tests intégration routes
3. Tests RBAC matrice 9 rôles
4. Swagger complet
5. Tests manuels Swagger UI

### Phase 4 : Validation (1h)
1. Couverture tests, revue sécurité, nettoyage

**Total : 6-9h + 30min migration**

---

## 📎 Fichiers à Créer/Modifier

### Nouveaux Fichiers
- `prisma/migrations/xxx_add_logistics_accountant_roles/`
- `src/modules/users/users.types.ts`
- `src/modules/users/users.validators.ts`
- `src/modules/users/users.events.ts`
- `src/modules/users/users.service.ts`
- `src/modules/users/users.controller.ts`
- `src/modules/users/users.routes.ts`
- `src/modules/users/addresses.service.ts`
- `src/modules/users/addresses.controller.ts`
- `src/modules/users/addresses.routes.ts`
- `src/modules/users/index.ts`

### Fichiers à Modifier
- `prisma/schema.prisma` → 2 rôles + 2 modèles history
- `src/middlewares/rbac.ts` → Hiérarchie + permissions 12 rôles
- `src/app.ts` → `app.use('/api/users', userRoutes)`

---

## ❓ Validation Requise

### Migrations Prisma
- [ ] `LOGISTICS_MANAGER` et `ACCOUNTANT` ajoutés à `Role`
- [ ] `UserStatusHistory` créé (reason obligatoire, changedBy, metadata)
- [ ] `UserRoleHistory` créé (changedBy, metadata)
- [ ] Relations `changedByUser` vers `User` sur les deux modèles

### RBAC
- [ ] `ROLE_HIERARCHY` : 12 rôles (niveaux 0, 10, 20, 30, 40, 100)
- [ ] `ROLE_PERMISSIONS` : permissions e-commerce pour 12 rôles
- [ ] `canManageRole` fonctionne avec nouvelle hiérarchie

### Séparation Back-Office / Client
- [ ] `/api/auth/*` : Client seulement (profil, adresses, mdp, sessions)
- [ ] `/api/users/*` : Back-office seulement (admin, direction, staff)
- [ ] `/api/users/me/addresses` : Client (délégué à addresses.routes)
- [ ] Jamais de fonctionnalité admin dans endpoints client

### Relations Modules
- [ ] `user.addresses[]` géré par USERS (CRUD)
- [ ] Modules Orders/Deliveries/Returns lisent `user.addresses` pour livraison
- [ ] Pas de logique commande/paiement/livraison dans USERS

---

**Version** : 3.0 (E-Commerce Focus)  
**Date** : 2026-11-18  
**Statut** : Prête pour validation finale