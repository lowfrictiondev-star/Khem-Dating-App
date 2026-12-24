import { User } from '@/types/User';
import { privacyService } from '@/services/PrivacyService';

export const mockUsers: User[] = [
  {
    id: '1',
    name: 'Emma',
    age: 25,
    photos: [
      'https://images.pexels.com/photos/774909/pexels-photo-774909.jpeg?auto=compress&cs=tinysrgb&w=800',
      'https://images.pexels.com/photos/1239291/pexels-photo-1239291.jpeg?auto=compress&cs=tinysrgb&w=800',
    ],
    bio: 'Adventure seeker 🌸 Love hiking, coffee, and good conversations. Let\'s explore the world together!',
    location: 'New York',
    occupation: 'Marketing Manager',
    distance: 2,
    verified: true,
    interests: ['Travel', 'Photography', 'Coffee', 'Hiking'],
    instagramHandle: 'emma_adventures',
    instagramPhotos: [
      'https://images.pexels.com/photos/1239291/pexels-photo-1239291.jpeg?auto=compress&cs=tinysrgb&w=400',
      'https://images.pexels.com/photos/1858175/pexels-photo-1858175.jpeg?auto=compress&cs=tinysrgb&w=400',
      'https://images.pexels.com/photos/1819483/pexels-photo-1819483.jpeg?auto=compress&cs=tinysrgb&w=400',
    ],
    privacySettings: {
      ...privacyService.getDefaultPrivacySettings(),
      venueOnlyMatching: true,
    },
  },
  {
    id: '2',
    name: 'Sophia',
    age: 28,
    photos: [
      'https://images.pexels.com/photos/1858175/pexels-photo-1858175.jpeg?auto=compress&cs=tinysrgb&w=800',
      'https://images.pexels.com/photos/1819483/pexels-photo-1819483.jpeg?auto=compress&cs=tinysrgb&w=800',
    ],
    bio: 'Yoga instructor & foodie 🧘‍♀️ Looking for someone who appreciates mindful living and great meals.',
    location: 'Brooklyn',
    occupation: 'Yoga Instructor',
    distance: 5,
    verified: true,
    interests: ['Yoga', 'Cooking', 'Meditation', 'Art'],
    instagramHandle: 'sophia_zen',
    instagramPhotos: [
      'https://images.pexels.com/photos/1858175/pexels-photo-1858175.jpeg?auto=compress&cs=tinysrgb&w=400',
      'https://images.pexels.com/photos/1819483/pexels-photo-1819483.jpeg?auto=compress&cs=tinysrgb&w=400',
      'https://images.pexels.com/photos/1542085/pexels-photo-1542085.jpeg?auto=compress&cs=tinysrgb&w=400',
    ],
    privacySettings: privacyService.getDefaultPrivacySettings(),
  },
  {
    id: '3',
    name: 'Olivia',
    age: 26,
    photos: [
      'https://images.pexels.com/photos/1542085/pexels-photo-1542085.jpeg?auto=compress&cs=tinysrgb&w=800',
      'https://images.pexels.com/photos/1388558/pexels-photo-1388558.jpeg?auto=compress&cs=tinysrgb&w=800',
    ],
    bio: 'Artist & dog lover 🎨🐕 Always creating something new. Swipe right if you love spontaneous adventures!',
    location: 'Manhattan',
    occupation: 'Graphic Designer',
    distance: 3,
    verified: false,
    interests: ['Art', 'Dogs', 'Music', 'Design'],
    instagramHandle: 'olivia_creates',
    instagramPhotos: [
      'https://images.pexels.com/photos/1542085/pexels-photo-1542085.jpeg?auto=compress&cs=tinysrgb&w=400',
      'https://images.pexels.com/photos/1388558/pexels-photo-1388558.jpeg?auto=compress&cs=tinysrgb&w=400',
      'https://images.pexels.com/photos/1130626/pexels-photo-1130626.jpeg?auto=compress&cs=tinysrgb&w=400',
    ],
    privacySettings: {
      ...privacyService.getDefaultPrivacySettings(),
      showInstagram: true,
    },
  },
  {
    id: '4',
    name: 'Isabella',
    age: 24,
    photos: [
      'https://images.pexels.com/photos/1130626/pexels-photo-1130626.jpeg?auto=compress&cs=tinysrgb&w=800',
      'https://images.pexels.com/photos/1385472/pexels-photo-1385472.jpeg?auto=compress&cs=tinysrgb&w=800',
    ],
    bio: 'Dancing through life 💃 Professional dancer who loves books, wine, and deep conversations under the stars.',
    location: 'Queens',
    occupation: 'Professional Dancer',
    distance: 7,
    verified: true,
    interests: ['Dancing', 'Books', 'Wine', 'Theater'],
    instagramHandle: 'isabella_dances',
    instagramPhotos: [
      'https://images.pexels.com/photos/1130626/pexels-photo-1130626.jpeg?auto=compress&cs=tinysrgb&w=400',
      'https://images.pexels.com/photos/1385472/pexels-photo-1385472.jpeg?auto=compress&cs=tinysrgb&w=400',
      'https://images.pexels.com/photos/1704488/pexels-photo-1704488.jpeg?auto=compress&cs=tinysrgb&w=400',
    ],
    privacySettings: privacyService.getDefaultPrivacySettings(),
  },
  {
    id: '5',
    name: 'Ava',
    age: 27,
    photos: [
      'https://images.pexels.com/photos/1704488/pexels-photo-1704488.jpeg?auto=compress&cs=tinysrgb&w=800',
      'https://images.pexels.com/photos/1858175/pexels-photo-1858175.jpeg?auto=compress&cs=tinysrgb&w=800',
    ],
    bio: 'Tech enthusiast & rock climber 🧗‍♀️ Building the future by day, conquering mountains by weekend.',
    location: 'Brooklyn',
    occupation: 'Software Engineer',
    distance: 4,
    verified: true,
    interests: ['Technology', 'Rock Climbing', 'Gaming', 'Coding'],
    instagramHandle: 'ava_codes',
    instagramPhotos: [
      'https://images.pexels.com/photos/1704488/pexels-photo-1704488.jpeg?auto=compress&cs=tinysrgb&w=400',
      'https://images.pexels.com/photos/1858175/pexels-photo-1858175.jpeg?auto=compress&cs=tinysrgb&w=400',
      'https://images.pexels.com/photos/774909/pexels-photo-774909.jpeg?auto=compress&cs=tinysrgb&w=400',
    ],
    privacySettings: {
      ...privacyService.getDefaultPrivacySettings(),
      venueOnlyMatching: false, // More open to matches
    },
  },
];