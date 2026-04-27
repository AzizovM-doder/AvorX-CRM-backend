import { Processor, WorkerHost, OnWorkerEvent } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { PrismaService } from '../../../common/prisma/prisma.service';
import { Injectable, Logger } from '@nestjs/common';

@Processor('subscriptions')
@Injectable()
export class SubscriptionProcessor extends WorkerHost {
  private readonly logger = new Logger(SubscriptionProcessor.name);

  constructor(private prisma: PrismaService) {
    super();
  }

  async process(job: Job<any, any, string>): Promise<any> {
    switch (job.name) {
      case 'deactivate-expired':
        return this.handleDeactivation();
      default:
        this.logger.warn(`Unknown job name: ${job.name}`);
    }
  }

  private async handleDeactivation() {
    this.logger.log('Running daily subscription deactivation check...');

    const result = await this.prisma.subscription.updateMany({
      where: {
        endsAt: { lt: new Date() },
        isActive: true,
      },
      data: {
        isActive: false,
      },
    });

    this.logger.log(`Deactivated ${result.count} expired subscriptions.`);
    return result;
  }

  @OnWorkerEvent('completed')
  onCompleted(job: Job) {
    this.logger.log(`Job ${job.id} completed.`);
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job, error: Error) {
    this.logger.error(`Job ${job.id} failed with error: ${error.message}`);
  }
}
