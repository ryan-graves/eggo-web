import { parseHomeSkeleton, readStoredHomeSkeleton, storeHomeSkeleton } from './homeSkeletonMemory';

describe('home skeleton memory', () => {
  afterEach(() => {
    window.localStorage.clear();
  });

  it('has nothing to offer before a Home view has been shown', () => {
    expect(readStoredHomeSkeleton()).toBeNull();
    expect(parseHomeSkeleton(readStoredHomeSkeleton())).toBeUndefined();
  });

  it('gives back the sections it was told about', () => {
    storeHomeSkeleton([
      { display: 'featured', count: 4 },
      { display: 'standard', count: 23 },
    ]);

    expect(parseHomeSkeleton(readStoredHomeSkeleton())).toEqual([
      { display: 'featured', count: 4 },
      { display: 'standard', count: 23 },
    ]);
  });

  it('keeps only the sections a skeleton could draw', () => {
    storeHomeSkeleton(
      Array.from({ length: 20 }, () => ({ display: 'gallery' as const, count: 9 }))
    );

    expect(parseHomeSkeleton(readStoredHomeSkeleton())).toHaveLength(6);
  });

  it('drops what it cannot read', () => {
    expect(parseHomeSkeleton('not json')).toBeUndefined();
    expect(parseHomeSkeleton('{"display":"featured"}')).toBeUndefined();
    expect(parseHomeSkeleton('[]')).toBeUndefined();
    expect(
      parseHomeSkeleton('[{"display":"carousel","count":-3},"nonsense",{"count":2.7}]')
    ).toEqual([
      { display: undefined, count: undefined },
      { display: undefined, count: 2 },
    ]);
  });
});
