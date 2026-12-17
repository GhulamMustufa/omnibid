import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthUser } from '@/lib/auth';
import { mergeProfileData, parseList } from '@/lib/profile';

export async function GET() {
  try {
    const { userId } = await getAuthUser();
    
    // If authenticated, look for their profile. Otherwise, fallback to the default global profile.
    const profileQuery = userId 
      ? { userId } 
      : { isDefault: true };

    const profile = await prisma.freelancerProfile.findFirst({
      where: profileQuery,
      include: {
        evidenceItems: {
          select: {
            id: true,
            evidenceId: true,
            type: true,
            title: true,
            description: true,
            technologies: true,
            url: true,
            verification: true,
          }
        }
      }
    });

    if (!profile) {
      if (userId) {
        // If a user has no profile, we can return null to signify they need to create one.
        return NextResponse.json({
          success: true,
          profile: null,
        });
      } else {
        return NextResponse.json({
          success: false,
          error: 'No default profile found. Please run seed or create one.',
        }, { status: 404 });
      }
    }

    return NextResponse.json({
      success: true,
      profile: {
        id: profile.id,
        name: profile.name,
        headline: profile.headline,
        bio: profile.bio,
        experienceYears: profile.experienceYears,
        skills: parseList(profile.skills),
        primarySkills: parseList(profile.primarySkills),
        preferredTechnologies: parseList(profile.preferredTechnologies),
        excludedTechnologies: parseList(profile.excludedTechnologies),
        preferredProjectTypes: parseList(profile.preferredProjectTypes),
        preferredIndustries: parseList(profile.preferredIndustries),
        location: profile.location || '',
        availability: profile.availability || 'Immediate / Full-time',
        targetHourlyRate: profile.targetHourlyRate,
        minProjectBudget: profile.minProjectBudget,
        version: profile.version || 1,
        isDefault: profile.isDefault,
        evidenceItems: profile.evidenceItems,
        createdAt: profile.createdAt,
        updatedAt: profile.updatedAt,
      }
    });
  } catch (error: any) {
    return NextResponse.json({
      success: false,
      error: error.message || 'Failed to fetch profile',
    }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  return handleSaveProfile(req);
}

export async function PUT(req: NextRequest) {
  return handleSaveProfile(req);
}

async function handleSaveProfile(req: NextRequest) {
  try {
    const { userId } = await getAuthUser();
    if (!userId) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const data = await req.json();

    // Check if the user already has a profile - strictly scoped to this authenticated user
    const existing = await prisma.freelancerProfile.findFirst({
      where: { userId }
    });
    
    // Security fix: never trust data.id from client payload to prevent IDOR cross-tenant profile overwrite
    const targetId = existing?.id;

    const nextVersion = existing ? (existing.version || 1) + 1 : 1;

    // Only fields in the payload change; missing fields keep old values.
    // primarySkills is synced into legacy skills so the analyzer sees them.
    const profileData = {
      ...mergeProfileData(existing as any, data),
      version: nextVersion,
      userId: userId,
      isDefault: false
    };

    let profile;
    if (targetId) {
      profile = await prisma.freelancerProfile.update({
        where: { id: targetId },
        data: profileData
      });
    } else {
      profile = await prisma.freelancerProfile.create({
        data: profileData
      });
    }

    return NextResponse.json({
      success: true,
      profile: {
        id: profile.id,
        name: profile.name,
        headline: profile.headline,
        bio: profile.bio,
        experienceYears: profile.experienceYears,
        skills: parseList(profile.skills),
        primarySkills: parseList(profile.primarySkills),
        preferredTechnologies: parseList(profile.preferredTechnologies),
        excludedTechnologies: parseList(profile.excludedTechnologies),
        preferredProjectTypes: parseList(profile.preferredProjectTypes),
        preferredIndustries: parseList(profile.preferredIndustries),
        location: profile.location || '',
        availability: profile.availability || '',
        targetHourlyRate: profile.targetHourlyRate,
        minProjectBudget: profile.minProjectBudget,
        version: profile.version,
        isDefault: profile.isDefault,
      },
    });
  } catch (error: any) {
    return NextResponse.json({
      success: false,
      error: error.message || 'Failed to save profile',
    }, { status: 500 });
  }
}
