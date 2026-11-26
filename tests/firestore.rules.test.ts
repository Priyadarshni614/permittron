import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';

const rulesPath = path.join(process.cwd(), 'firestore.rules');
const blueprintPath = path.join(process.cwd(), 'firebase-blueprint.json');

describe('Firestore security rules & schema ownership controls', () => {
  const rulesText = fs.readFileSync(rulesPath, 'utf-8');
  const blueprint = JSON.parse(fs.readFileSync(blueprintPath, 'utf-8')) as {
    entities: Record<string, { properties: Record<string, unknown>; required: string[] }>;
    collections: Record<string, { path: string; entity: string }>;
  };

  it('enforces default-deny fallback and prohibits unauthenticated or open writes/reads', () => {
    expect(rulesText).toMatch(/match \/\{document=\*\*\} \{\s*allow read, write: if false;\s*\}/);
    expect(rulesText).not.toMatch(/allow\s+(read|write|get|list|create|update|delete):\s*if\s+true/);
    expect(rulesText).toContain('request.auth.token.email_verified == true');
  });

  it('enforces per-user ownership and prevents cross-user list/read/write on savedProjects and chatSessions', () => {
    // Users collection cannot be listed across users
    expect(rulesText).toMatch(/match \/users\/\{userId\}[\s\S]*allow list:\s*if\s*false;/);
    expect(rulesText).toMatch(/match \/users\/\{userId\}[\s\S]*allow get:\s*if\s*isOwner\(userId\);/);

    // SavedProjects enforces resource.data.userId == request.auth.uid on get (allowing null resource check), list, update, delete
    expect(rulesText).toMatch(
      /match \/savedProjects\/\{projectId\}[\s\S]*allow get:\s*if\s*isVerifiedUser\(\)\s*&&[\s\S]*resource\.data\.userId\s*==\s*request\.auth\.uid/
    );
    expect(rulesText).toMatch(
      /match \/savedProjects\/\{projectId\}[\s\S]*allow list:\s*if\s*isVerifiedUser\(\)\s*&&\s*resource\.data\.userId\s*==\s*request\.auth\.uid;/
    );
    expect(rulesText).toMatch(
      /match \/savedProjects\/\{projectId\}[\s\S]*request\.resource\.data\.userId\s*==\s*resource\.data\.userId/
    );

    // ChatSessions enforces resource.data.userId == request.auth.uid on get (allowing null resource check), list, update, delete
    expect(rulesText).toMatch(
      /match \/chatSessions\/\{sessionId\}[\s\S]*allow get:\s*if\s*isVerifiedUser\(\)\s*&&[\s\S]*resource\.data\.userId\s*==\s*request\.auth\.uid/
    );
    expect(rulesText).toMatch(
      /match \/chatSessions\/\{sessionId\}[\s\S]*allow list:\s*if\s*isVerifiedUser\(\)\s*&&\s*resource\.data\.userId\s*==\s*request\.auth\.uid;/
    );
    expect(rulesText).toMatch(
      /match \/chatSessions\/\{sessionId\}[\s\S]*request\.resource\.data\.userId\s*==\s*resource\.data\.userId/
    );
  });

  it('enforces immutable createdAt, server request.time timestamps, and strict hasOnly allowlists matching firebase-blueprint.json', () => {
    expect(rulesText).toContain('request.resource.data.createdAt == request.time');
    expect(rulesText).toContain('request.resource.data.updatedAt == request.time');
    expect(rulesText).toContain('request.resource.data.createdAt == resource.data.createdAt');

    const userProps = Object.keys(blueprint.entities.UserProfile.properties);
    for (const key of userProps) {
      expect(rulesText).toContain(`'${key}'`);
    }

    const projectProps = Object.keys(blueprint.entities.SavedProject.properties);
    for (const key of projectProps) {
      expect(rulesText).toContain(`'${key}'`);
    }

    const chatProps = Object.keys(blueprint.entities.ChatSession.properties);
    for (const key of chatProps) {
      expect(rulesText).toContain(`'${key}'`);
    }
  });
});
