import { Module } from '@nestjs/common';
import { SecretCipher } from '../crypto/secret-cipher.js';
import { StoreSecretsService } from './store-secrets.service.js';

@Module({
  providers: [SecretCipher, StoreSecretsService],
  exports: [StoreSecretsService],
})
export class SecretsModule {}
