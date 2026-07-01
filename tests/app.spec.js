const { test, expect } = require('@playwright/test');

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.clear();
  });
  await page.goto('/');
  await page.waitForLoadState('networkidle');
});

test('학생을 추가하면 목록과 폼에 표시된다', async ({ page }) => {
  await page.getByTestId('add-student-btn').click();

  const state = await page.evaluate(() => window.__getState());
  expect(state.students.length).toBe(1);
  expect(state.selectedId).toBe(state.students[0].id);

  await expect(page.getByTestId('form-title')).toBeVisible();
  await expect(page.getByTestId(`student-card-${state.students[0].id}`)).toBeVisible();
});

test('필수 항목을 입력하고 저장하면 완료 뱃지로 바뀌고 토스트가 표시된다', async ({ page }) => {
  const student = await page.evaluate(() => window.__addStudent());
  const id = student.id;

  await expect(page.getByTestId(`progress-badge-${id}`)).toHaveText('미작성');

  await page.getByTestId('field-name').fill('홍길동');
  await page.getByTestId('field-number').fill('3');
  await page.getByTestId('field-guardianName').fill('홍아무개');
  await page.getByTestId('field-guardianPhone').fill('010-1234-5678');

  await page.getByTestId('save-btn').click();

  await expect(page.getByTestId('toast')).toHaveText('저장되었습니다.');
  await expect(page.getByTestId(`progress-badge-${id}`)).toHaveText('완료');
});

test('필수 항목이 비어있으면 저장 시 에러 표시가 나타난다', async ({ page }) => {
  await page.evaluate(() => window.__addStudent());

  await page.getByTestId('save-btn').click();

  await expect(page.getByTestId('toast')).toHaveText('필수 항목을 입력해주세요.');
  await expect(page.getByTestId('error-name')).toBeVisible();
  await expect(page.getByTestId('field-name')).toHaveClass(/field-error/);
});

test('저장된 학생 정보는 새 페이지에서도 localStorage로부터 유지된다', async ({ page, context }) => {
  await page.evaluate(() => window.__addStudent());
  await page.getByTestId('field-name').fill('김영희');
  await page.getByTestId('field-number').fill('7');
  await page.getByTestId('field-guardianName').fill('김보호자');
  await page.getByTestId('field-guardianPhone').fill('010-9999-0000');
  await page.getByTestId('save-btn').click();
  await expect(page.getByTestId('toast')).toHaveText('저장되었습니다.');

  const newPage = await context.newPage();
  await newPage.goto('/');
  await newPage.waitForLoadState('networkidle');

  const state = await newPage.evaluate(() => window.__getState());
  expect(state.students.length).toBe(1);
  expect(state.students[0].name).toBe('김영희');

  await newPage.close();
});

test('검색어를 입력하면 이름이 일치하는 학생만 목록에 남는다', async ({ page }) => {
  await page.evaluate(() => {
    window.__addStudent({ name: '이철수', number: '1' });
    window.__addStudent({ name: '박민지', number: '2' });
  });

  await page.getByTestId('search-input').fill('이철수');

  await expect(page.getByTestId('student-list')).toContainText('이철수');
  await expect(page.getByTestId('student-list')).not.toContainText('박민지');
});

test('완료 필터 탭을 누르면 필수 항목을 채운 학생만 표시된다', async ({ page }) => {
  await page.evaluate(() => {
    window.__addStudent({
      name: '완료학생', number: '1',
      guardianName: '보호자1', guardianPhone: '010-0000-0001'
    });
    window.__addStudent({ name: '미작성학생', number: '2' });
  });

  await page.getByTestId('filter-complete').click();

  await expect(page.getByTestId('student-list')).toContainText('완료학생');
  await expect(page.getByTestId('student-list')).not.toContainText('미작성학생');
});

test('삭제 버튼 클릭 시 확인 대화상자를 승인하면 학생이 목록에서 사라진다', async ({ page }) => {
  const student = await page.evaluate(() =>
    window.__addStudent({
      name: '삭제대상', number: '9',
      guardianName: '보호자', guardianPhone: '010-1111-2222'
    })
  );

  page.once('dialog', (dialog) => dialog.accept());
  await page.getByTestId('delete-btn').click();

  await expect(page.getByTestId(`student-card-${student.id}`)).toHaveCount(0);
  const state = await page.evaluate(() => window.__getState());
  expect(state.students.length).toBe(0);
});

test('학생이 없을 때는 빈 상태 안내가 표시된다', async ({ page }) => {
  await expect(page.getByTestId('empty-state')).toBeVisible();
  await expect(page.getByTestId('empty-list')).toBeVisible();
});
