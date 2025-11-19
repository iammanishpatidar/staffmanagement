import { PassportStrategy } from '@nestjs/passport';
import {
  Strategy,
  VerifyCallback,
  Profile,
  StrategyOptions,
} from 'passport-google-oauth20';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { GoogleUserDto } from '../dto/google-auth.dto.js';

@Injectable()
export class GoogleStrategy extends PassportStrategy(Strategy, 'google') {
  constructor(configService: ConfigService) {
    const clientId = configService.get<string>('GOOGLE_CLIENT_ID');
    const clientSecret = configService.get<string>('GOOGLE_CLIENT_SECRET');
    const callbackURL = configService.get<string>('GOOGLE_CALLBACK_URL');

    if (!clientId || !clientSecret || !callbackURL) {
      throw new Error('Missing required Google OAuth configuration');
    }

    const options: StrategyOptions = {
      clientID: clientId,
      clientSecret: clientSecret,
      callbackURL: callbackURL,
      scope: ['email', 'profile'],
    };
    super(options);
  }

  async validate(
    accessToken: string,
    refreshToken: string,
    profile: Profile,
    done: VerifyCallback,
  ): Promise<void> {
    try {
      if (!profile?.emails?.[0]?.value) {
        throw new UnauthorizedException('Email not provided by Google');
      }

      if (!profile?.id) {
        throw new UnauthorizedException('Google profile ID not provided');
      }

      const user: GoogleUserDto = {
        email: profile.emails[0].value,
        firstName: profile.name?.givenName || '',
        lastName: profile.name?.familyName || '',
        picture: profile.photos?.[0]?.value,
        accessToken: profile.id, // Use profile ID as provider ID
      };

      done(null, user);
    } catch (error) {
      done(error, undefined);
    }
  }
}
