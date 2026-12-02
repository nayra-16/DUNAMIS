import { Router } from 'express';
import { authenticate } from '../../middlewares/auth';
import { favoritesController } from './favorites.controller';

const router = Router();

router.use(authenticate);
router.get('/', favoritesController.list.bind(favoritesController));
router.post('/', favoritesController.add.bind(favoritesController));
router.delete('/:productId', favoritesController.remove.bind(favoritesController));

export { router as favoritesRoutes };
