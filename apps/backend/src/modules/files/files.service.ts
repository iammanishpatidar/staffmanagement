import { Injectable, NotFoundException } from '@nestjs/common';
import { s3Utility } from '../../common/s3.util.js';

@Injectable()
export class FilesService {
  /**
   * Generate a CloudFront signed URL for accessing a private S3 object
   * Note: This is a placeholder implementation. You'll need to implement
   * actual CloudFront signed URL generation based on your CloudFront setup.
   */
  async generateSignedUrl(key: string): Promise<{
    signedUrl: string;
    key: string;
    expiresAt: Date;
  }> {
    // First, check if the object exists in S3
    const objectExists = await s3Utility.objectExists(key);
    if (!objectExists) {
      throw new NotFoundException(`File not found: ${key}`);
    }

    // Fixed expiration time: 24 hours for logo URLs
    const expiresIn = 24 * 60 * 60; // 24 hours in seconds
    const expiresAt = new Date(Date.now() + expiresIn * 1000);

    // TODO: Replace this with actual CloudFront signed URL generation
    // For now, return an S3 signed URL as a placeholder
    // You'll need to implement CloudFront signing with your private key
    const signedUrl = await s3Utility.getSignedDownloadUrl(key, { expiresIn });

    console.log(
      `[FilesService] Generated signed URL for key: ${key}, expires: ${expiresAt}`,
    );

    return {
      signedUrl,
      key,
      expiresAt,
    };
  }

  /**
   * TODO: Implement actual CloudFront signed URL generation
   *
   * This method should:
   * 1. Load your CloudFront private key
   * 2. Create a policy statement
   * 3. Sign the policy with your private key
   * 4. Generate the CloudFront URL with Policy, Signature, and Key-Pair-Id parameters
   *
   * Example implementation structure:
   *
   * private generateCloudFrontSignedUrl(key: string, expiresIn: number): string {
   *   const cloudFrontDomain = process.env.CLOUDFRONT_DOMAIN;
   *   const keyPairId = process.env.CLOUDFRONT_KEY_PAIR_ID;
   *   const privateKey = process.env.CLOUDFRONT_PRIVATE_KEY;
   *
   *   const url = `https://${cloudFrontDomain}/${key}`;
   *   const expiration = Math.floor(Date.now() / 1000) + expiresIn;
   *
   *   // Create policy
   *   const policy = {
   *     Statement: [{
   *       Resource: url,
   *       Condition: {
   *         DateLessThan: {
   *           'AWS:EpochTime': expiration
   *         }
   *       }
   *     }]
   *   };
   *
   *   // Sign policy and create URL
   *   // ... implement signing logic
   *
   *   return `${url}?Policy=${encodedPolicy}&Signature=${signature}&Key-Pair-Id=${keyPairId}`;
   * }
   */
}
