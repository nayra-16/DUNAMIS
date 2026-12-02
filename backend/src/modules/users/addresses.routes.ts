import { Router } from 'express';
import { addressesController } from './addresses.controller';
import { authenticate } from '../../middlewares/auth';
import { validateBody, validateParams, validateQuery } from '../../middlewares/validation';
import {
  createAddressSchema,
  updateAddressSchema,
  setDefaultAddressSchema,
  addressIdParamSchema,
} from './users.validators';

const router = Router();

/**
 * @swagger
 * tags:
 *   name: User Addresses
 *   description: Gestion des adresses de l'utilisateur connecté
 */

/**
 * @swagger
 * /api/users/me/addresses:
 *   get:
 *     summary: Liste mes adresses
 *     tags: [User Addresses]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Liste des adresses
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: object
 *                   properties:
 *                     addresses:
 *                       type: array
 *                       items:
 *                         $ref: '#/components/schemas/Address'
 *       401:
 *         description: Non authentifié
 */
router.get('/', authenticate, addressesController.list);

/**
 * @swagger
 * /api/users/me/addresses/default:
 *   get:
 *     summary: Récupère mon adresse par défaut
 *     tags: [User Addresses]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Adresse par défaut
 *       404:
 *         description: Aucune adresse par défaut
 *       401:
 *         description: Non authentifié
 */
router.get('/default', authenticate, addressesController.getDefault);

/**
 * @swagger
 * /api/users/me/addresses:
 *   post:
 *     summary: Ajoute une adresse
 *     tags: [User Addresses]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [label, firstName, lastName, phone, line1, neighborhood, city, commune, region]
 *             properties:
 *               label:
 *                 type: string
 *                 maxLength: 50
 *                 example: "Domicile"
 *               firstName:
 *                 type: string
 *                 maxLength: 50
 *               lastName:
 *                 type: string
 *                 maxLength: 50
 *               phone:
 *                 type: string
 *                 pattern: '^(\+228|00228)?[0-9]{8}$'
 *                 example: "+22890123456"
 *               line1:
 *                 type: string
 *                 maxLength: 200
 *               line2:
 *                 type: string
 *                 maxLength: 200
 *                 nullable: true
 *               neighborhood:
 *                 type: string
 *                 maxLength: 100
 *               deliveryInstructions:
 *                 type: string
 *                 maxLength: 500
 *               city:
 *                 type: string
 *                 maxLength: 100
 *               commune:
 *                 type: string
 *                 maxLength: 100
 *               region:
 *                 type: string
 *                 maxLength: 100
 *               country:
 *                 type: string
 *                 pattern: '^[A-Z]{2}$'
 *                 default: "TG"
 *               isDefault:
 *                 type: boolean
 *                 default: false
 *               latitude:
 *                 type: number
 *                 minimum: -90
 *                 maximum: 90
 *               longitude:
 *                 type: number
 *                 minimum: -180
 *                 maximum: 180
 *     responses:
 *       201:
 *         description: Adresse ajoutée
 *       400:
 *         description: Données invalides
 *       401:
 *         description: Non authentifié
 */
router.post('/', authenticate, validateBody(createAddressSchema), addressesController.create);

/**
 * @swagger
 * /api/users/me/addresses/{id}:
 *   put:
 *     summary: Modifie une adresse
 *     tags: [User Addresses]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               label:
 *                 type: string
 *                 maxLength: 50
 *               firstName:
 *                 type: string
 *                 maxLength: 50
 *               lastName:
 *                 type: string
 *                 maxLength: 50
 *               phone:
 *                 type: string
 *                 pattern: '^(\+228|00228)?[0-9]{8}$'
 *               line1:
 *                 type: string
 *                 maxLength: 200
 *               line2:
 *                 type: string
 *                 maxLength: 200
 *                 nullable: true
 *               neighborhood:
 *                 type: string
 *                 maxLength: 100
 *               deliveryInstructions:
 *                 type: string
 *                 maxLength: 500
 *                 nullable: true
 *               city:
 *                 type: string
 *                 maxLength: 100
 *               commune:
 *                 type: string
 *                 maxLength: 100
 *               region:
 *                 type: string
 *                 maxLength: 100
 *               country:
 *                 type: string
 *                 pattern: '^[A-Z]{2}$'
 *               isDefault:
 *                 type: boolean
 *               latitude:
 *                 type: number
 *                 minimum: -90
 *                 maximum: 90
 *                 nullable: true
 *               longitude:
 *                 type: number
 *                 minimum: -180
 *                 maximum: 180
 *                 nullable: true
 *     responses:
 *       200:
 *         description: Adresse modifiée
 *       400:
 *         description: Données invalides ou aucun champ fourni
 *       404:
 *         description: Adresse non trouvée
 *       403:
 *         description: Accès non autorisé
 *       401:
 *         description: Non authentifié
 */
router.put('/:id', authenticate, validateParams(addressIdParamSchema), validateBody(updateAddressSchema), addressesController.update);

/**
 * @swagger
 * /api/users/me/addresses/{id}/default:
 *   patch:
 *     summary: Définit une adresse comme par défaut
 *     tags: [User Addresses]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Adresse définie par défaut
 *       404:
 *         description: Adresse non trouvée
 *       403:
 *         description: Accès non autorisé
 *       401:
 *         description: Non authentifié
 */
router.patch('/:id/default', authenticate, validateParams(setDefaultAddressSchema), addressesController.setDefault);

/**
 * @swagger
 * /api/users/me/addresses/{id}:
 *   delete:
 *     summary: Supprime une adresse
 *     tags: [User Addresses]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Adresse supprimée
 *       404:
 *         description: Adresse non trouvée
 *       403:
 *         description: Accès non autorisé
 *       401:
 *         description: Non authentifié
 */
router.delete('/:id', authenticate, validateParams(addressIdParamSchema), addressesController.delete);

export default router;