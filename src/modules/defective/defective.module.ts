import { Module } from '@nestjs/common';
import { DefectiveService } from './defective.service';
import { DefectiveController } from './defective.controller';

@Module({
  controllers: [DefectiveController],
  providers: [DefectiveService],
  exports: [DefectiveService],
})
export class DefectiveModule {}
